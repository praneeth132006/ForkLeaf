// @vitest-environment jsdom
import { expect, it } from "vitest";
import {
  mapRemotePictures,
  mayLoad,
  parseRemoteChoice,
  remoteHost,
  remotePictures,
  waitingPicture,
} from "./remote-pictures";

const note = [
  "![a](https://tracker.example/p.gif?who=me)",
  '![b](//cdn.example/b.png "title") ![mine](./assets/c.png)',
  '<img width="1" src="http://pixel.example/x">',
  "```md\n![code](https://code.example/x.png)\n```",
  "`![inline](https://inline.example/x.png)`",
].join("\n\n");

it("finds pictures on other sites, and not the ones in code or in the notebook", () => {
  expect(remotePictures(note)).toEqual([
    "https://tracker.example/p.gif?who=me",
    "//cdn.example/b.png",
    "http://pixel.example/x",
  ]);
});

it("rewrites only the address", () => {
  const next = mapRemotePictures(note, (src) => (src.startsWith("//") ? "./assets/b.png" : src));
  expect(next).toBe(note.replace("//cdn.example/b.png", "./assets/b.png"));
});

it("loads nothing until its site is allowed", () => {
  const none = parseRemoteChoice("");
  expect(mayLoad("https://a.example/x.png", none)).toBe(false);
  expect(mayLoad("./assets/x.png", none)).toBe(true);
  expect(mayLoad("data:image/png;base64,AA", none)).toBe(true);
  expect(mayLoad("https://a.example/x.png", { always: false, hosts: ["a.example"] })).toBe(true);
  expect(mayLoad("https://b.example/x.png", { always: true, hosts: [] })).toBe(true);
  expect(remoteHost("/api/x")).toBeNull();
  expect(waitingPicture("https://a.example/x.png")).toMatch(/^data:image\/svg\+xml/);
});
