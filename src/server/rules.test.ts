import { expect, test } from "bun:test";
import path from "path";
import { resolveMedia, ytDlpArgs } from "./media";

// AGENTS.md: "Every action states the permission it needs". getState only reads, so it needs none.
test("every action and command that changes playback or binaries states the permission it needs", async () => {
  const source = await Bun.file(path.join(import.meta.dir, "index.ts")).text();
  const blocks = source.split(/c\.(?:actions|commands)\.register\(\{/).slice(1);
  const found = blocks.map((block) => ({
    name: block.match(/name: "([^"]+)"/)?.[1],
    native: block.match(/^\s*requiresNativePermission: (Permission\.\w+)/m)?.[1],
    grant: block.match(/^\s*requiresPermission: (\w+)/m)?.[1],
  }));

  expect(found.map((f) => f.name).sort()).toEqual(["getState", "pause", "play", "resume", "seek", "shiver-update-yt-dlp", "stop"]);
  for (const { name, native, grant } of found) {
    if (name === "getState" || name === "shiver-update-yt-dlp") continue;
    // the native permission can't be waived by the plugin's own grant, which the owner narrows per role
    expect(native, `${name} has no requiresNativePermission`).toBe("Permission.JOIN_VOICE_CHANNELS");
    expect(grant, `${name} has no requiresPermission`).toBe("CONTROL_PLAYBACK");
  }
  expect(found.find((f) => f.name === "shiver-update-yt-dlp")?.native).toBe("Permission.MANAGE_PLUGINS");
  // SDK 3 refuses a requiresPermission that was never registered, so the key must be declared
  expect(source).toMatch(/c\.permissions\.register\(\[\s*\{\s*key: CONTROL_PLAYBACK,/);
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
