import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import {
  AVAILABILITY_WORKER_EDIT,
  REMIND_DAYS,
  WITHDRAW_DAYS,
  settingError,
} from "@/lib/settings/setting-errors";

function refusal(status: number, data: unknown): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError("refused", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers,
    config: { headers },
    data,
  });
}

const invalid = (detail?: string) =>
  refusal(400, { error: "invalid_setting_value", ...(detail ? { detail } : {}) });

describe("settingError", () => {
  it("explains the reminder days: a comma list of whole days, 1 to 365", () => {
    expect(settingError(invalid(), REMIND_DAYS)).toEqual({ kind: "remindDays" });
  });

  it("explains the withdrawal days: one whole day, 1 to 365", () => {
    expect(settingError(invalid(), WITHDRAW_DAYS)).toEqual({ kind: "withdrawDays" });
  });

  it("explains the worker-edit switch: true or false only", () => {
    expect(settingError(invalid(), AVAILABILITY_WORKER_EDIT)).toEqual({ kind: "booleanOnly" });
  });

  it("passes the server's detail on for a key it has no words for", () => {
    expect(settingError(invalid("Must be a number."), "task.something")).toEqual({
      kind: "invalidValue",
      detail: "Must be a number.",
    });
    expect(settingError(invalid(), "task.something")).toEqual({ kind: "invalidValue" });
  });

  it("reads an empty value from problem-details, which carry no error code", () => {
    const err = refusal(400, { title: "One or more validation errors occurred.", errors: { Value: ["The Value field is required."] } });
    expect(settingError(err, REMIND_DAYS)).toEqual({ kind: "emptyValue" });
  });

  it("reads a bodyless 403 as a missing grant", () => {
    expect(settingError(refusal(403, ""), REMIND_DAYS)).toEqual({ kind: "forbidden" });
  });

  it("falls back to a generic failure for anything else", () => {
    expect(settingError(refusal(400, { error: "something_new" }), REMIND_DAYS)).toEqual({
      kind: "generic",
    });
    expect(settingError(refusal(500, ""), REMIND_DAYS)).toEqual({ kind: "generic" });
    expect(settingError(new Error("offline"), REMIND_DAYS)).toEqual({ kind: "generic" });
  });
});
