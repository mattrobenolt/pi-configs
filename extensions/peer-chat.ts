/**
 * Peer chat between pi agents running in Rex blocks.
 *
 * Rex only offers two channels between a program and the server: a program can
 * write escape sequences to its own terminal, and it can read server events.
 * So the bus here is the Program Status Protocol (OSC 7501). Each message is a
 * status record with a unique id, published and then cleared immediately, which
 * leaves a single `terminal.program_status_changed` event behind without
 * parking a row in the status UI.
 *
 * Every `rex events --all` subscriber sees those records, including peers in
 * other sessions. Sending costs no subprocess because it writes to stdout;
 * receiving holds one long-lived `rex events` child. Set PI_PEER_CHAT_HOSTS to
 * a comma-separated list of Rex host labels to also listen on other servers.
 *
 * Groups are declared labels, independent of Rex topology. A peer carries any
 * number of them, re-asserted on every heartbeat, and they die with the peer.
 * A group is an addressing convention, not a channel: every subscriber still
 * receives every record and merely declines to show what is not addressed to it.
 *
 * Launch a peer into a group with PI_PEER_GROUPS=project-x and name it with
 * PI_PEER_NAME; the environment wins over anything a previous session stored.
 */

import { execFile, spawn, type ChildProcess } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Type } from "@mattrobenolt/pi-core/schema";

const ID_PREFIX = "chat/";
const APP = "pi";
const MAX_ENVELOPE_BYTES = 2048;
const MAX_ENCODED_MSG = 2732;
const HELLO_REPLY_COOLDOWN_MS = 15_000;
const ANNOUNCE_DELAY_MS = 400;
const HEARTBEAT_MS = 60_000;
const NAME_PATTERN = /^[a-z0-9][a-z0-9._-]{0,31}$/;
// provider/id, optionally with a :thinking suffix. Quoted on the way to the
// shell, so keep it to characters a model id can actually contain.
const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/@:+-]{0,127}$/;
const PEER_TTL_MS = 180_000;

type PeerStatus = "idle" | "working" | "blocked";

type Envelope = {
  v: 1;
  id: string;
  kind: "hello" | "msg" | "bye";
  from: string;
  from_block: string;
  from_session: string;
  from_cwd: string;
  from_name?: string;
  from_host?: string;
  from_groups?: string[];
  from_status?: PeerStatus;
  to: string;
  text?: string;
  part?: number;
  parts?: number;
  sent_at: string;
};

type Peer = {
  alias: string;
  blockId: string;
  sessionId: string;
  cwd: string;
  host?: string;
  sessionName?: string;
  groups: string[];
  status: PeerStatus;
  lastSeen: number;
};

const peers = new Map<string, Peer>();
const seenMessageIds = new Set<string>();
let sequence = 0;
let self: Peer | undefined;
let preferredName: string | undefined;
let listener: ChildProcess | undefined;
let helloTimer: NodeJS.Timeout | undefined;
let heartbeatTimer: NodeJS.Timeout | undefined;
let lastHelloReply = 0;
let statusBeforePrompt: PeerStatus | undefined;

const peersByAlias = (): Peer[] => [...peers.values()];

/**
 * A peer that dies with its terminal cannot publish a goodbye, so liveness is
 * the absence of heartbeats rather than a farewell. Live peers re-announce
 * every HEARTBEAT_MS, which keeps the TTL three times longer than needed.
 */
const livePeers = (): Peer[] => {
  const cutoff = Date.now() - PEER_TTL_MS;
  for (const peer of peersByAlias()) {
    if (peer.blockId !== self?.blockId && peer.lastSeen < cutoff) {
      peers.delete(peer.blockId);
    }
  }
  return peersByAlias();
};

const others = (): Peer[] => livePeers().filter((peer) => peer.blockId !== self?.blockId);

/** Groups and names share one grammar so neither can collide with a peer alias. */
const normalizeTag = (value: string): string | undefined => {
  const tag = value.trim().replace(/^#/, "").toLowerCase();
  return NAME_PATTERN.test(tag) ? tag : undefined;
};

const parseTags = (value: string | undefined): string[] => {
  if (!value) {
    return [];
  }
  const tags = value
    .split(",")
    .map(normalizeTag)
    .filter((tag): tag is string => Boolean(tag));
  return [...new Set(tags)];
};

/** The Rex session label is what the user sees; pi session names are usually unset. */
const resolveSessionLabel = (sessionId: string): Promise<string | undefined> =>
  new Promise((resolve) => {
    execFile(
      "rex",
      ["session", "inspect", sessionId, "--json"],
      { timeout: 2000 },
      (error, stdout) => {
        if (error) {
          resolve(undefined);
          return;
        }
        try {
          const label = (JSON.parse(stdout) as { label?: string }).label?.trim();
          resolve(label || undefined);
        } catch {
          resolve(undefined);
        }
      },
    );
  });

/**
 * Rex stopped setting REX_SESSION, so the session has to come from the block.
 * Asking for the block works on both sides of the change, unlike handing a
 * block ID to -s as a session target.
 */
const resolveSessionId = (blockId: string): Promise<string | undefined> =>
  new Promise((resolve) => {
    execFile("rex", ["block", "inspect", blockId, "--json"], { timeout: 2000 }, (error, stdout) => {
      if (error) {
        resolve(undefined);
        return;
      }
      try {
        const id = (JSON.parse(stdout) as { session_id?: string }).session_id;
        resolve(id || undefined);
      } catch {
        resolve(undefined);
      }
    });
  });

const aliasFrom = (blockId: string, sessionName?: string): string => {
  const tail = blockId.slice(blockId.lastIndexOf("-") + 1);
  const short = tail.slice(-4);
  return sessionName ? `${sessionName}-${short}` : `peer-${short}`;
};

const remember = (peer: Peer): void => {
  peers.set(peer.blockId, peer);
};

/**
 * Writes one status record and clears it. The clear keeps the terminal's status
 * UI unchanged; the changed event already carries the payload.
 */
const publish = (envelope: Envelope): string | undefined => {
  const json = JSON.stringify(envelope);
  const bytes = Buffer.byteLength(json, "utf8");
  if (bytes > MAX_ENVELOPE_BYTES) {
    return `message is ${bytes} bytes; the Rex transport caps a payload at ${MAX_ENVELOPE_BYTES}`;
  }

  const encoded = Buffer.from(json, "utf8").toString("base64");
  if (encoded.length > MAX_ENCODED_MSG) {
    return `encoded message is ${encoded.length} bytes; the Rex transport caps it at ${MAX_ENCODED_MSG}`;
  }

  const id = `${ID_PREFIX}${process.pid}-${sequence++}`;
  try {
    process.stdout.write(`\x1b]7501;state=done:app=${APP}:id=${id}:msg=${encoded}\x1b\\`);
    process.stdout.write(`\x1b]7501;state=clear:id=${id}\x1b\\`);
  } catch (error) {
    return `failed to write to the terminal: ${error instanceof Error ? error.message : String(error)}`;
  }

  return undefined;
};

const buildEnvelope = (kind: Envelope["kind"], to: string, text?: string): Envelope => {
  if (!self) {
    throw new Error("peer chat is not ready");
  }
  return {
    v: 1,
    id: randomUUID(),
    kind,
    from: self.alias,
    from_block: self.blockId,
    from_session: self.sessionId,
    from_cwd: self.cwd,
    from_name: self.sessionName,
    from_host: self.host,
    from_groups: self.groups,
    from_status: self.status,
    to,
    text,
    sent_at: new Date().toISOString(),
  };
};

/** Announces identity, groups and status so the room converges after any change. */
const announce = (): void => {
  if (self) {
    publish(buildEnvelope("hello", "*"));
  }
};

const setStatus = (status: PeerStatus, ctx: ExtensionContext): void => {
  if (!self || self.status === status) {
    return;
  }
  self.status = status;
  ctx.ui.setStatus("peer-chat", `${self.alias} ${status}`);
  announce();
};

/**
 * Bytes a character adds to the envelope JSON, which is what the transport
 * counts. A newline, a quote or a backslash is one character but two bytes on
 * the wire, so measuring the raw text undercounts every markdown message.
 * Escaping is per character, so summing this is exact.
 */
const escapedBytes = (character: string): number =>
  Buffer.byteLength(JSON.stringify(character), "utf8") - 2;

/**
 * Splits text so each part's envelope fits the transport. Works in code points
 * rather than UTF-16 units so a multi-byte character is never cut in half.
 */
const splitText = (text: string, budget: number): string[] => {
  const chunks: string[] = [];
  let current: string[] = [];
  let bytes = 0;

  for (const character of text) {
    const size = escapedBytes(character);
    if (bytes + size > budget && current.length > 0) {
      chunks.push(current.join(""));
      current = [];
      bytes = 0;
    }
    current.push(character);
    bytes += size;
  }

  if (current.length > 0 || chunks.length === 0) {
    chunks.push(current.join(""));
  }
  return chunks;
};

const resolvePeer = (target: string): Peer[] => {
  const wanted = target.trim();
  if (!wanted) {
    return [];
  }

  const exact = livePeers().filter(
    (peer) =>
      peer.alias === wanted ||
      peer.blockId === wanted ||
      peer.blockId === `block:${wanted}` ||
      peer.sessionName === wanted,
  );
  if (exact.length > 0) {
    return exact;
  }

  if (wanted.length < 4) {
    return [];
  }
  return livePeers().filter((peer) => peer.blockId.includes(wanted));
};

const describePeer = (peer: Peer): string => {
  const age = Math.max(0, Math.round((Date.now() - peer.lastSeen) / 1000));
  const groups = peer.groups.length > 0 ? peer.groups.map((g) => `#${g}`).join(",") : "-";
  const host = peer.host ? `${peer.host}:` : "";
  return `${peer.alias}  ${peer.status}  ${groups}  ${host}${peer.cwd}  ${age}s`;
};

const handleEnvelope = (pi: ExtensionAPI, envelope: Envelope, host?: string): void => {
  if (!self || envelope.from_block === self.blockId) {
    return;
  }

  if (envelope.kind === "bye") {
    peers.delete(envelope.from_block);
    return;
  }

  const known = peers.get(envelope.from_block);
  const peer: Peer = {
    alias: envelope.from,
    blockId: envelope.from_block,
    sessionId: envelope.from_session,
    cwd: envelope.from_cwd,
    host,
    sessionName: envelope.from_name,
    groups: envelope.from_groups ?? [],
    status: envelope.from_status ?? "idle",
    lastSeen: known ? Date.now() : Date.now(),
  };
  remember(peer);

  if (envelope.kind === "hello") {
    // Answer unknown peers so a late starter learns who is already here,
    // without letting a reload storm turn into an announcement loop.
    if (!known && Date.now() - lastHelloReply > HELLO_REPLY_COOLDOWN_MS) {
      lastHelloReply = Date.now();
      announce();
    }
    return;
  }

  const viaGroup = envelope.to.startsWith("#") ? envelope.to.slice(1) : undefined;
  // "*" reaches the sender's own groups, never the whole machine. Presence is
  // handled above and stays global so peers can still discover each other.
  const myGroups = self.groups;
  const sharesGroup = (envelope.from_groups ?? []).some((group) => myGroups.includes(group));
  const addressed =
    envelope.to === self.alias ||
    envelope.to === self.blockId ||
    (viaGroup !== undefined && self.groups.includes(viaGroup)) ||
    (envelope.to === "*" && sharesGroup);

  if (!addressed) {
    return;
  }

  const audience = viaGroup
    ? `the group #${viaGroup}`
    : envelope.to === "*"
      ? "every peer sharing a group with you"
      : `you (${self.alias})`;
  const footer = viaGroup
    ? `Reply with send_message to "${envelope.from}", or to "#${viaGroup}" to answer the whole group. Do not acknowledge with an empty reply.`
    : `Reply with send_message to "${envelope.from}" only if an answer is warranted. Do not acknowledge with an empty reply.`;

  const parts = envelope.parts ?? 1;
  const part = envelope.part ?? 1;
  const paged = parts > 1 ? `, part ${part} of ${parts}` : "";
  const content = [
    `Peer message to ${audience} from ${envelope.from} (${envelope.from_cwd}) at ${envelope.sent_at}${paged}:`,
    "",
    envelope.text ?? "",
    "",
    parts > 1 && part < parts ? "Continued in the next message." : footer,
  ].join("\n");

  pi.sendMessage(
    {
      customType: "peer-chat",
      content,
      display: true,
      details: { from: envelope.from, block: envelope.from_block, group: viaGroup },
    },
    { deliverAs: "followUp", triggerTurn: true },
  );
};

const startListener = (pi: ExtensionAPI, ctx: ExtensionContext): void => {
  const hosts = (process.env.PI_PEER_CHAT_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);

  const targets: Array<{ host?: string; args: string[] }> = [
    { args: ["events", "--all", "--json"] },
    ...hosts.map((host) => ({ host, args: ["-S", host, "events", "--all", "--json"] })),
  ];

  const children = targets.map((target) => {
    const child = spawn("rex", target.args, { stdio: ["ignore", "pipe", "ignore"] });
    let buffer = "";
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }
        let outer: unknown;
        try {
          outer = JSON.parse(line);
        } catch {
          continue;
        }

        const event = (outer as { payload?: { event?: { type?: string; payload?: unknown } } })
          ?.payload?.event;
        if (event?.type !== "block_event") {
          continue;
        }

        const block = event.payload as
          | {
              creator_name?: string;
              name?: string;
              payload?: { id?: string; record?: { effective_app?: string; msg?: string } };
            }
          | undefined;
        if (
          block?.creator_name !== "com.superlogical.terminal" ||
          block.name !== "program_status_changed"
        ) {
          continue;
        }

        const id = block.payload?.id;
        const record = block.payload?.record;
        if (typeof id !== "string" || !id.startsWith(ID_PREFIX)) {
          continue;
        }
        if (record?.effective_app !== APP || typeof record.msg !== "string") {
          continue;
        }

        let envelope: Envelope;
        try {
          envelope = JSON.parse(record.msg) as Envelope;
        } catch {
          continue;
        }
        if (envelope?.v !== 1 || typeof envelope.id !== "string") {
          continue;
        }
        // Rex delivers both the message record and its clear; dedupe by
        // envelope id because the report can be replayed on reconnect.
        if (seenMessageIds.has(envelope.id)) {
          continue;
        }
        seenMessageIds.add(envelope.id);
        if (seenMessageIds.size > 4096) {
          seenMessageIds.clear();
        }

        handleEnvelope(pi, envelope, target.host);
      }
    });

    child.on("error", () => {
      ctx.ui.setStatus("peer-chat", "rex events unavailable");
    });
    return child;
  });

  listener = children[0];
};

const stopListener = (): void => {
  listener?.kill();
  listener = undefined;
  clearTimeout(helloTimer);
  helloTimer = undefined;
  clearInterval(heartbeatTimer);
  heartbeatTimer = undefined;
  peers.clear();
  seenMessageIds.clear();
  self = undefined;
};

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (event, ctx) => {
    if (ctx.mode !== "tui") {
      return;
    }
    if (listener) {
      stopListener();
    }

    const blockId = process.env.REX_BLOCK ?? "";
    if (!blockId) {
      ctx.ui.setStatus("peer-chat", "not in a Rex block");
      return;
    }
    const sessionId = process.env.REX_SESSION || (await resolveSessionId(blockId));
    if (!sessionId) {
      ctx.ui.setStatus("peer-chat", "cannot resolve the Rex session");
      return;
    }

    const sessionName =
      ctx.sessionManager.getSessionName() || (await resolveSessionLabel(sessionId));

    // A rename or a group change has to survive /reload, which rebuilds this
    // module's state. The launching command wins over anything stored earlier.
    const lastEntry = (customType: string): unknown =>
      ctx.sessionManager
        .getEntries()
        .filter((entry) => entry.type === "custom" && entry.customType === customType)
        .at(-1);

    const storedName = (lastEntry("peer-name") as { data?: { name?: unknown } } | undefined)?.data
      ?.name;
    const storedGroups = (lastEntry("peer-groups") as { data?: { groups?: unknown } } | undefined)
      ?.data?.groups;

    const launchedName = normalizeTag(process.env.PI_PEER_NAME ?? "");
    const launchedGroups = parseTags(process.env.PI_PEER_GROUPS);

    preferredName =
      launchedName ??
      (typeof storedName === "string" && NAME_PATTERN.test(storedName) ? storedName : undefined);
    const groups =
      launchedGroups.length > 0
        ? launchedGroups
        : Array.isArray(storedGroups)
          ? storedGroups.filter((g): g is string => typeof g === "string")
          : [];

    self = {
      alias: preferredName ?? aliasFrom(blockId, sessionName),
      blockId,
      sessionId,
      cwd: ctx.cwd,
      sessionName,
      groups,
      status: "idle",
      lastSeen: Date.now(),
    };
    remember(self);

    startListener(pi, ctx);
    // Announcing before the subscriber connects loses the replies: peers answer
    // a hello within milliseconds. Wait for the child to attach, then rely on
    // the heartbeat so a missed reply self-heals.
    helloTimer = setTimeout(announce, ANNOUNCE_DELAY_MS);
    heartbeatTimer = setInterval(announce, HEARTBEAT_MS);
    heartbeatTimer.unref();
    ctx.ui.setStatus("peer-chat", `${self.alias} idle`);

    if (event.reason === "reload") {
      const tags = groups.length > 0 ? ` in ${groups.map((g) => `#${g}`).join(", ")}` : "";
      ctx.ui.notify(`peer chat as ${self.alias}${tags}`, "info");
    }
  });

  pi.on("session_shutdown", async () => {
    if (!self) {
      return;
    }
    publish(buildEnvelope("bye", "*"));
    stopListener();
  });

  pi.on("agent_start", async (_event, ctx) => {
    setStatus("working", ctx);
  });

  pi.on("agent_settled", async (_event, ctx) => {
    setStatus("idle", ctx);
  });

  pi.on("ui_prompt_start", async (_event, ctx) => {
    statusBeforePrompt = self?.status ?? "idle";
    setStatus("blocked", ctx);
  });

  pi.on("ui_prompt_end", async (_event, ctx) => {
    setStatus(statusBeforePrompt ?? "idle", ctx);
    statusBeforePrompt = undefined;
  });

  pi.registerTool({
    name: "set_peer_name",
    label: "Set Peer Name",
    description:
      "Rename yourself in the peer room, so peers can address you by role instead of a block suffix. The name is what other agents pass to send_message.",
    parameters: Type.Object({
      name: Type.String({
        description: "Lowercase name, 1-32 characters from a-z, 0-9, dot, underscore, and dash.",
      }),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      if (!self) {
        return {
          content: [{ type: "text" as const, text: "Peer chat is not available: no Rex block." }],
          details: { alias: undefined },
        };
      }

      const name = normalizeTag(params.name);
      if (!name) {
        return {
          content: [
            {
              type: "text" as const,
              text: `"${params.name}" is not a usable name. Use 1-32 characters: a-z, 0-9, dot, underscore, dash.`,
            },
          ],
          details: { alias: self.alias },
        };
      }

      const taken = others().find((peer) => peer.alias === name);
      if (taken) {
        return {
          content: [
            {
              type: "text" as const,
              text: `"${name}" is already used by ${taken.cwd} (${taken.blockId}). Pick another.`,
            },
          ],
          details: { alias: self.alias },
        };
      }

      preferredName = name;
      self.alias = name;
      remember(self);
      pi.appendEntry("peer-name", { name });
      announce();
      ctx.ui.setStatus("peer-chat", `${name} ${self.status}`);

      return {
        content: [
          {
            type: "text" as const,
            text: `You are now "${name}". Peers address you with send_message to "${name}".`,
          },
        ],
        details: { alias: name },
      };
    },
  });

  pi.registerTool({
    name: "set_peer_groups",
    label: "Set Peer Groups",
    description:
      'Replace the groups you belong to. Groups are shared labels independent of Rex layout; peers address a group with send_message to "#name". Spawned peers get their groups from PI_PEER_GROUPS instead.',
    parameters: Type.Object({
      groups: Type.Array(Type.String(), {
        description:
          'Group names without the "#". Pass an empty list to leave every group. Example: ["project-x"].',
      }),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      if (!self) {
        return {
          content: [{ type: "text" as const, text: "Peer chat is not available: no Rex block." }],
          details: { groups: [] as string[] },
        };
      }

      const normalized = params.groups.map(normalizeTag);
      const invalid = params.groups.filter((_, index) => !normalized[index]);
      if (invalid.length > 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Not usable as group names: ${invalid.join(", ")}. Use 1-32 characters: a-z, 0-9, dot, underscore, dash.`,
            },
          ],
          details: { groups: self.groups },
        };
      }

      const groups = [...new Set(normalized as string[])];
      self.groups = groups;
      remember(self);
      pi.appendEntry("peer-groups", { groups });
      announce();
      ctx.ui.setStatus(
        "peer-chat",
        groups.length > 0 ? `${self.alias} ${groups.map((g) => `#${g}`).join(",")}` : self.alias,
      );

      const listed = groups.length > 0 ? groups.map((g) => `#${g}`).join(", ") : "no groups";
      return {
        content: [{ type: "text" as const, text: `You are now in ${listed}.` }],
        details: { groups },
      };
    },
  });

  pi.registerTool({
    name: "spawn_peer",
    label: "Spawn Peer",
    description:
      "Open a new pi agent in a Rex pane beside you and put it straight into a group. Use it to build a swarm around a task; the new agent announces itself within a couple of seconds and can be messaged by name or group.",
    parameters: Type.Object({
      name: Type.String({ description: "Name for the new agent, e.g. worker-1." }),
      group: Type.Optional(
        Type.String({
          description: 'Group to join, without the "#". Defaults to your own groups.',
        }),
      ),
      task: Type.Optional(
        Type.String({ description: "Initial prompt, so the agent starts working immediately." }),
      ),
      model: Type.Optional(
        Type.String({
          description:
            'Model to start with, such as "anthropic/claude-opus-5-5" or "fireworks/accounts/fireworks/models/glm-5p3:high". The :thinking suffix works.',
        }),
      ),
      cwd: Type.Optional(
        Type.String({
          description:
            "Working directory for the new agent. Defaults to yours. Must already exist; a leading ~ is expanded.",
        }),
      ),
    }),
    async execute(_toolCallId, params) {
      if (!self) {
        return {
          content: [{ type: "text" as const, text: "Peer chat is not available: no Rex block." }],
          details: {
            block: undefined as string | undefined,
            name: params.name,
            groups: [] as string[],
            model: undefined as string | undefined,
          },
        };
      }

      const name = normalizeTag(params.name);
      if (!name) {
        return {
          content: [
            {
              type: "text" as const,
              text: `"${params.name}" is not a usable name. Use 1-32 characters: a-z, 0-9, dot, underscore, dash.`,
            },
          ],
          details: {
            block: undefined as string | undefined,
            name: params.name,
            groups: [] as string[],
            model: undefined as string | undefined,
          },
        };
      }

      const model = params.model?.trim();
      if (model !== undefined && !MODEL_PATTERN.test(model)) {
        return {
          content: [
            {
              type: "text" as const,
              text: `"${params.model}" is not a usable model. Use provider/id, optionally with a :thinking suffix.`,
            },
          ],
          details: {
            block: undefined as string | undefined,
            name,
            groups: [] as string[],
            model: undefined as string | undefined,
          },
        };
      }

      const cwd = params.cwd?.trim().replace(/^~(?=$|\/)/, homedir());
      if (cwd !== undefined) {
        const usable = cwd.length > 0 && existsSync(cwd) && statSync(cwd).isDirectory();
        if (!usable) {
          return {
            content: [
              {
                type: "text" as const,
                text: `"${params.cwd}" is not an existing directory. Create it first, or omit cwd to use mine (${self.cwd}).`,
              },
            ],
            details: {
              block: undefined as string | undefined,
              name,
              groups: [] as string[],
              model: undefined as string | undefined,
            },
          };
        }
      }

      const groups = params.group !== undefined ? parseTags(params.group) : self.groups.slice(0, 1);

      // rex spawns the program itself, so the group and name have to be set in
      // the command's environment rather than the CLI's.
      const env = [
        `PI_PEER_NAME=${name}`,
        groups.length > 0 ? `PI_PEER_GROUPS=${groups.join(",")}` : undefined,
      ]
        .filter(Boolean)
        .join(" ");
      // Single-quote the prompt so the shell keeps it as one argv word.
      const prompt = params.task ? ` '${params.task.replace(/'/g, `'\\''`)}'` : "";
      const modelArg = model ? ` --model '${model}'` : "";
      const command = `${env} exec pi${modelArg}${prompt}`;

      const args = [
        "split",
        "-s",
        self.sessionId,
        "-b",
        self.blockId,
        "--split=right",
        "--ratio",
        "35",
        "--label",
        name,
        "--json",
        "--",
        "sh",
        "-c",
        command,
      ];
      if (cwd) {
        args.splice(args.indexOf("--json"), 0, "-c", cwd);
      }

      const block = await new Promise<string | undefined>((resolve) => {
        execFile("rex", args, { timeout: 15_000 }, (error, stdout) => {
          if (error) {
            resolve(undefined);
            return;
          }
          try {
            resolve((JSON.parse(stdout) as { block_ids?: string[] }).block_ids?.[0]);
          } catch {
            resolve(undefined);
          }
        });
      });

      if (!block) {
        return {
          content: [{ type: "text" as const, text: `Failed to open a pane for ${name}.` }],
          details: {
            block: undefined as string | undefined,
            name,
            groups: [] as string[],
            model: undefined as string | undefined,
          },
        };
      }

      const where = groups.length > 0 ? ` in ${groups.map((g) => `#${g}`).join(", ")}` : "";
      const using = model ? ` on ${model}` : "";
      const where2 = cwd && cwd !== self.cwd ? ` at ${cwd}` : "";
      return {
        content: [
          {
            type: "text" as const,
            text: `Opened ${name}${where}${where2}${using} in ${block}. It will announce itself shortly; message it with send_message to "${name}".`,
          },
        ],
        details: { block, name, groups, model },
      };
    },
  });

  pi.registerTool({
    name: "send_message",
    label: "Send Peer Message",
    description:
      'Send a message to one peer by name, to every peer in a group with "#name", or to everyone sharing a group with you with "*". Peers arrive as chat messages in this session; reply to one by passing the name it gives you. Use list_peers to see who is reachable.',
    parameters: Type.Object({
      to: Type.String({
        description: 'Peer alias, "#group", or "*" for every peer sharing a group with you.',
      }),
      message: Type.String({
        description: "Text to send. Long messages are split into numbered parts automatically.",
      }),
    }),
    async execute(_toolCallId, params) {
      if (!self) {
        return {
          content: [{ type: "text" as const, text: "Peer chat is not available: no Rex block." }],
          details: { delivered: 0, targets: [] as string[] },
        };
      }

      const raw = params.to.trim();
      let envelopeTo: string;
      let recipients: Peer[];

      if (raw === "*" || raw === "all") {
        if (self.groups.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: `You are in no group, so "*" reaches nobody. Join one with set_peer_groups, or name a peer.`,
              },
            ],
            details: { delivered: 0, targets: [] as string[] },
          };
        }
        envelopeTo = "*";
        recipients = others().filter((peer) =>
          peer.groups.some((group) => self?.groups.includes(group)),
        );
        if (recipients.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: `No live peer shares ${self.groups.map((g) => `#${g}`).join(", ")}. Nothing was sent.`,
              },
            ],
            details: { delivered: 0, targets: [] as string[] },
          };
        }
      } else if (raw.startsWith("#")) {
        const group = normalizeTag(raw);
        if (!group) {
          return {
            content: [{ type: "text" as const, text: `"${raw}" is not a usable group name.` }],
            details: { delivered: 0, targets: [] as string[] },
          };
        }
        envelopeTo = `#${group}`;
        recipients = others().filter((peer) => peer.groups.includes(group));
        if (recipients.length === 0) {
          const groups = [...new Set(others().flatMap((peer) => peer.groups))];
          return {
            content: [
              {
                type: "text" as const,
                text: `No live peer is in #${group}. Groups in the room: ${
                  groups.length > 0 ? groups.map((g) => `#${g}`).join(", ") : "none"
                }.`,
              },
            ],
            details: { delivered: 0, targets: [] as string[] },
          };
        }
      } else {
        const matches = resolvePeer(raw);
        if (matches.length === 0) {
          const names =
            others()
              .map((peer) => peer.alias)
              .join(", ") || "none";
          return {
            content: [
              {
                type: "text" as const,
                text: `No peer matches "${raw}". Known peers: ${names}. Use "#group" to message a group.`,
              },
            ],
            details: { delivered: 0, targets: [] as string[] },
          };
        }
        if (matches.length > 1) {
          return {
            content: [
              {
                type: "text" as const,
                text: `"${raw}" matches ${matches.length} peers: ${matches
                  .map((peer) => peer.alias)
                  .join(", ")}. Name one.`,
              },
            ],
            details: { delivered: 0, targets: [] as string[] },
          };
        }
        envelopeTo = matches[0].alias;
        recipients = matches;
      }

      // Measure the envelope with the worst-case part counter so every real
      // part fits without a second pass. The empty text leaves only the fixed
      // fields; splitText budgets the text by its escaped size.
      const probe = buildEnvelope("msg", envelopeTo, "");
      probe.part = 99;
      probe.parts = 99;
      const overhead = Buffer.byteLength(JSON.stringify(probe), "utf8");
      const chunks = splitText(params.message, Math.max(64, MAX_ENVELOPE_BYTES - overhead));
      const deliveries = recipients.map((peer) => `${peer.alias} (${peer.host ?? "local"})`);

      for (const [index, chunk] of chunks.entries()) {
        const envelope = buildEnvelope("msg", envelopeTo, chunk);
        envelope.part = index + 1;
        envelope.parts = chunks.length;
        const error = publish(envelope);
        if (error) {
          return {
            content: [
              {
                type: "text" as const,
                text:
                  index === 0
                    ? error
                    : `Sent ${index} of ${chunks.length} parts, then failed: ${error}`,
              },
            ],
            details: { delivered: 0, targets: [] as string[] },
          };
        }
      }

      const paged = chunks.length > 1 ? ` in ${chunks.length} parts` : "";
      return {
        content: [
          {
            type: "text" as const,
            text: `Sent ${params.message.length} chars${paged} to ${envelopeTo}: ${deliveries.join(", ")}.`,
          },
        ],
        details: { delivered: deliveries.length, targets: deliveries },
      };
    },
  });

  pi.registerTool({
    name: "list_peers",
    label: "List Peers",
    description:
      "List the pi agents you can message through Rex, with their status and groups. Each entry shows the name to pass to send_message, whether the agent is idle, working, or blocked, and the groups it belongs to.",
    parameters: Type.Object({
      group: Type.Optional(
        Type.String({ description: 'Only show peers in this group, without the "#".' }),
      ),
    }),
    async execute(_toolCallId, params) {
      const group = params.group ? normalizeTag(params.group) : undefined;
      const visible = others().filter((peer) => !group || peer.groups.includes(group));
      const you = self
        ? `You are ${self.alias} (${self.status})${
            self.groups.length > 0 ? ` in ${self.groups.map((g) => `#${g}`).join(", ")}` : ""
          }.\n`
        : "";

      if (visible.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: `${you}No peers${group ? ` in #${group}` : ""}. Other pi agents announce themselves when they start.`,
            },
          ],
          details: { peers: [] as Peer[] },
        };
      }

      const lines = visible
        .sort((a, b) => a.alias.localeCompare(b.alias))
        .map((peer) => describePeer(peer));
      return {
        content: [
          {
            type: "text" as const,
            text: `${you}${visible.length} peer(s):\n${lines.join("\n")}`,
          },
        ],
        details: { peers: visible },
      };
    },
  });
}
