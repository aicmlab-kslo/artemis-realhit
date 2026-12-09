import { afterEach, describe, expect, it } from "vitest";
import { errorMessage } from "../client/src/lib/errors";
import { importBackup } from "../client/src/lib/localStore";
import { setLang } from "./i18n";

afterEach(() => setLang("zh"));

describe("local backup errors", () => {
  it("rejects an unrelated file with a written Chinese message before database access", async () => {
    setLang("zh");
    await expect(importBackup({})).rejects.toThrow("此檔案不是 Artemis 備份。");
    expect(errorMessage(new Error("此檔案不是 Artemis 備份。"))).toBe("此檔案不是 Artemis 備份。");
  });

  it("rejects an empty backup before database access", async () => {
    await expect(importBackup({ app: "artemis-realthit", profiles: [] })).rejects.toThrow("備份中沒有使用者紀錄。");
  });

  it("translates local errors in the English interface", () => {
    setLang("en");
    expect(errorMessage(new Error("此檔案不是 Artemis 備份。"))).toBe("This file is not an Artemis backup.");
    expect(errorMessage(new Error("備份中沒有使用者紀錄。"))).toBe("The backup contains no user records.");
  });
});
