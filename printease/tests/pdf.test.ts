import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { detectPageCount, validateFileType } from "../src/lib/pdf";

describe("PDF Page Detection", () => {
  it("counts exact pages of generated multi-page PDF", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    pdf.addPage();
    pdf.addPage();
    pdf.addPage();
    const bytes = await pdf.save();
    const buffer = Buffer.from(bytes);

    const valid = validateFileType("sample.pdf", "application/pdf", buffer);
    expect(valid.valid).toBe(true);

    const pages = await detectPageCount(buffer, ".pdf");
    expect(pages).toBe(4);
  });

  it("returns 1 page for image extensions", async () => {
    const pages = await detectPageCount(Buffer.from([0xff, 0xd8, 0xff]), ".jpg");
    expect(pages).toBe(1);
  });
});
