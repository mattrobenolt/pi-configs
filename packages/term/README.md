# Term

The `term` tool runs programs in Rex terminal panes. Use it for programs that outlive a tool call or need a TTY: dev servers, watchers, log tails, REPLs, and TUIs. Use bash for one-shot commands, including slow builds and test suites.

The first `start` opens a background tab named `pi: term` in the Rex session that runs pi. Later panes split inside that tab. If pi does not run inside Rex, the tool creates a Rex session with the label `pi-term`.

## Actions

```json
{"action":"start","name":"web","command":"pnpm dev","cwd":"app"}
{"action":"wait","name":"web","pattern":"ready on"}
{"action":"read","name":"web"}
{"action":"send","name":"web","keys":["ctrl+c"]}
{"action":"stop","name":"web"}
{"action":"list"}
```

- `start` runs `command` through `sh -c` inside `direnv exec`, so the program gets the project environment. Without `command`, the pane runs an interactive login shell.
- `read` returns output since the last `read` or `wait`. `view: "tail"` returns the last lines. `view: "screen"` returns the visible screen and is the default for full-screen programs.
- `send` types `text` exactly, optionally presses Enter, then presses `keys` in Rex key syntax.
- `wait` waits for `pattern` in unread output, or for the program to exit when `pattern` is absent. Patterns are literal unless `regex` is true. A timeout leaves the program running.

`wait` does not poll for exits. The tool keeps one `rex events` subscription per session, so an exit resolves within milliseconds of the program ending. A status check every two seconds backs up a missed event or a dropped stream.

Rex reports no event when output changes, so a `wait` with a pattern reads output per tick: 100 ms at first, backing off to 500 ms. Without a pattern, a wait reads nothing until it ends.

- `stop` sends Ctrl-C, waits up to two seconds, and closes the pane.
- `list` shows every pane in the Rex session.

`name` also accepts the label or block ID of any pane in the session, including panes that the user opened.

## Behavior

The tool types nothing into a pane except the input that the agent sends. Panes stay open after the program exits, so the final output and exit status remain available until `stop`. Shells and REPLs echo typed text, so a `wait` pattern can match the echo. Use an anchored regex, such as `^42$`, to match only the result.

When the pi session ends, the tool closes the panes that it started. Panes that the user opened stay open.

## Tests

```sh
pnpm --filter term-extension test
TERM_INTEGRATION=1 pnpm --filter term-extension test:integration
```

The integration battery needs a running Rex server. It opens panes in the Rex session that holds `$REX_BLOCK` and closes them afterward.
