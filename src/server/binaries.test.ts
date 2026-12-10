import { afterAll, expect, test } from "bun:test";
import { createHash } from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { deflateRawSync } from "zlib";
import { download, latestYtDlpPin, setBinDir, unzipEntry } from "./media";

// a local download server, standing in for GitHub's release pages
const program = new TextEncoder().encode("#!/bin/sh\necho yt-dlp\n");
const sha256 = createHash("sha256").update(program).digest("hex");
const asset = process.platform === "win32" ? "yt-dlp.exe" : process.arch === "arm64" ? "yt-dlp_linux_aarch64" : "yt-dlp_linux";
let sums = "";
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: (req) => (new URL(req.url).pathname.endsWith("SHA2-256SUMS") ? new Response(sums) : new Response(program)),
});
const base = `http://127.0.0.1:${server.port}/latest/`;
const logger = { log: () => {}, error: () => {} };
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "shiver-bin-"));
const target = path.join(dir, process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");

setBinDir(dir);

afterAll(async () => {
  server.stop(true);
  await fs.rm(dir, { recursive: true, force: true });
});

test("a download with the pinned hash is installed", async () => {
  expect(await download("yt-dlp", logger, { url: `${base}${asset}`, sha256 })).toBe(target);
  expect(await Bun.file(target).text()).toContain("echo yt-dlp");
  await fs.rm(target);
});

test("a download with any other hash is refused, and nothing is left behind", async () => {
  const wrong = "0".repeat(64);

  await expect(download("yt-dlp", logger, { url: `${base}${asset}`, sha256: wrong })).rejects.toThrow("isn't the expected file");
  expect(await fs.exists(target)).toBe(false);
  expect(await fs.readdir(dir)).toEqual([]);
});

test("an update needs a matching SHA2-256SUMS line", async () => {
  sums = `${"1".repeat(64)}  yt-dlp_macos\n`;
  await expect(latestYtDlpPin(base)).rejects.toThrow("no hash");

  sums = `${"1".repeat(64)}  yt-dlp_macos\n${sha256}  ${asset}\n`;
  expect(await latestYtDlpPin(base)).toEqual({ url: `${base}${asset}`, sha256 });
});

test("the pinned downloads are fixed releases with a hash each", async () => {
  const source = await Bun.file(path.join(import.meta.dir, "media.ts")).text();
  const pins = [...source.matchAll(/url: `\$\{(?:YT_DLP|FFMPEG|DENO)\}[^`]+`, sha256: "([0-9a-f]+)"/g)];

  expect(pins).toHaveLength(9);
  for (const [, hash] of pins) expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(source).not.toMatch(/releases\/latest\/download\/(ffmpeg|yt-dlp|deno)/);
  expect(source).not.toContain("nightly");
});

/** A zip with the given files, the first stored and the rest deflated, as Deno's releases are. */
const makeZip = (files: Record<string, Uint8Array>) => {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  Object.entries(files).forEach(([name, data], i) => {
    const method = i === 0 ? 0 : 8;
    const body = method === 8 ? new Uint8Array(deflateRawSync(data)) : data;
    const n = new TextEncoder().encode(name);
    const local = new Uint8Array(30 + n.length);
    const lv = new DataView(local.buffer);

    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, body.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, n.length, true);
    local.set(n, 30);

    const c = new Uint8Array(46 + n.length);
    const cv = new DataView(c.buffer);

    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, body.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, n.length, true);
    cv.setUint32(42, offset, true);
    c.set(n, 46);
    parts.push(local, body);
    central.push(c);
    offset += local.length + body.length;
  });
  const size = central.reduce((t, c) => t + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);

  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, size, true);
  ev.setUint32(16, offset, true);

  return new Uint8Array(Buffer.concat([...parts, ...central, end]));
};

test("a program is found inside a zip, stored or deflated", () => {
  const deno = new TextEncoder().encode("deno ".repeat(1000));
  const zip = makeZip({ "README.md": new TextEncoder().encode("hi"), deno });

  expect(unzipEntry(zip, "deno")).toEqual(deno);
  expect(unzipEntry(makeZip({ deno }), "deno")).toEqual(deno);
  expect(() => unzipEntry(zip, "ffmpeg")).toThrow("not found");
  expect(() => unzipEntry(new Uint8Array(10), "deno")).toThrow();
});
