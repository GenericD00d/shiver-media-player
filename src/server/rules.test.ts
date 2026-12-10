import { expect, test } from "bun:test";
import path from "path";
import { resolveMedia, ytDlpArgs } from "./media";

// AGENTS.md: "Every action states the permission it needs". getState only reads, so it needs none.
test("every action and command that changes playback or binaries states the permission it needs", async () => {
  const source = await Bun.file(path.join(import.meta.dir, "index.ts")).text();
  const blocks = source.split(/c\.(?:actions|commands)\.register\(\{/).slice(1);
  const found = blocks.map((block) => ({
    name: block.match(/name: "([^"]+)"/)?.[1],
    requires: block.match(/^\s*requires: (Permission\.\w+)/m)?.[1],
  }));

  expect(found.map((f) => f.name).sort()).toEqual(["getState", "pause", "play", "resume", "seek", "shiver-update-yt-dlp", "stop"]);
  for (const { name, requires } of found) {
    if (name === "getState") continue;
    expect(requires, `${name} has no requires`).toBeDefined();
  }
  expect(found.find((f) => f.name === "shiver-update-yt-dlp")?.requires).toBe("Permission.MANAGE_PLUGINS");
});

// AGENTS.md: "A link must be a full http(s) URL, and reaches yt-dlp after --".
test("only http(s) links reach yt-dlp, and always after --", async () => {
  const logger = { log: () => {}, error: () => {} };

  for (const bad of ["file:///etc/passwd", "--exec=sh", "ftp://x", "javascript:alert(1)", "/etc/passwd"]) {
    await expect(resolveMedia(bad, { maxHeight: 720, guard: "http://g", logger })).rejects.toThrow("http(s)");
  }
  for (const url of ["https://y/watch?v=1", "http://x/-rf"]) {
    const args = ytDlpArgs(url, { maxHeight: 720, guard: "http://g" });

    expect(args.at(-1)).toBe(url);
    expect(args.at(-2)).toBe("--");
  }
});
