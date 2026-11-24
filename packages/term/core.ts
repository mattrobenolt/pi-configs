export type OutputMatch = { matchedText: string; matchedLine: string };

export function outputMatcher(pattern: string, regex: boolean) {
  if (!pattern.length) throw new Error("pattern must be nonempty.");
  let re: RegExp | undefined;
  if (regex) {
    try {
      re = new RegExp(pattern, "m");
    } catch (error) {
      throw new Error(`Invalid regex: ${String(error)}. Omit regex to match literal text.`);
    }
  }
  return (output: string): OutputMatch | null => {
    const match = re?.exec(output);
    const index = re ? (match?.index ?? -1) : output.indexOf(pattern);
    if (index < 0) return null;
    const start = output.lastIndexOf("\n", index - 1) + 1;
    const end = output.indexOf("\n", index);
    return {
      matchedText: match ? match[0] : pattern,
      matchedLine: output.slice(start, end < 0 ? output.length : end),
    };
  };
}

export function linesOf(content: string): string[] {
  const text = content.replaceAll("\r\n", "\n").replace(/\n+$/, "");
  return text.length ? text.split("\n") : [];
}

export type Cursor = { count: number; last: string };

export function cursorAt(lines: string[]): Cursor {
  return { count: lines.length, last: lines.at(-1) ?? "" };
}

// A program may still be writing the last returned line, such as a prompt or a
// progress bar. Return that line again only if its text changed.
export function unread(lines: string[], cursor: Cursor) {
  let start = cursor.count;
  if (start > lines.length) start = 0;
  else if (start > 0 && lines[start - 1] !== cursor.last) start--;
  return { output: lines.slice(start).join("\n"), cursor: cursorAt(lines) };
}

export function launchCommand(command: string, cwd: string, direnv: boolean): string[] {
  const argv = ["sh", "-c", command];
  // Matches the bash tool, which runs inside the project's direnv environment.
  return direnv ? ["env", "DIRENV_LOG_FORMAT=", "direnv", "exec", cwd, ...argv] : argv;
}
