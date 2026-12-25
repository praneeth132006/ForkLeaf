import { beforeEach, expect, it, vi } from "vitest";
import { planImport } from "./importer";

const fromDocx = vi.hoisted(() => vi.fn());
vi.mock("@forkleaf/exporter", () => ({ fromDocx }));

const doc = (path: string) => ({ path, file: new File(["x"], path.split("/").pop()!) });
const options = { source: "markdown" as const, destination: "In", taken: [] as string[] };

beforeEach(() => {
  fromDocx.mockReset();
  fromDocx.mockImplementation(async (_data: ArrayBuffer, folder: string) => ({
    markdown: `Hi ![](${folder}image1.png)\n`,
    pictures: [{ name: "image1.png", data: new Uint8Array([1]) }],
  }));
});

it("makes a note and a folder of pictures from a Word document", async () => {
  const plan = await planImport([doc("My report.docx")], options);
  expect(plan.notes).toEqual([
    {
      from: "My report.md",
      path: "In/My report.md",
      content: "Hi ![](My%20report-pictures/image1.png)\n",
    },
  ]);
  expect(plan.assets.map((asset) => asset.path)).toEqual(["In/My report-pictures/image1.png"]);
});

it("points at the picture where it landed when the name was taken", async () => {
  const plan = await planImport([doc("a.docx")], {
    ...options,
    taken: ["In/a-pictures/image1.png"],
  });
  expect(plan.notes[0]!.content).toContain(plan.assets[0]!.path.replace("In/", ""));
});

it("reads a document once however often the plan is made", async () => {
  const input = doc("a.docx");
  await planImport([input], options);
  await planImport([input], { ...options, destination: "Else" });
  expect(fromDocx).toHaveBeenCalledTimes(1);
});

it("says why one could not be read, and passes over Word's own lock files", async () => {
  fromDocx.mockRejectedValue(new Error("Locked."));
  const plan = await planImport([doc("a.docx"), doc("~$a.docx")], options);
  expect(plan.skipped).toEqual([{ path: "a.docx", reason: "Locked." }]);
  expect(plan.notes).toEqual([]);
});
