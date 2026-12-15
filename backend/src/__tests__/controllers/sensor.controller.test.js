"use strict";

jest.mock("../../database/connections/prisma_client", () => ({
  device: { findUnique: jest.fn() },
}));
jest.mock("../../sse/sse_manager", () => ({}));
jest.mock("../../repositories/sensor_redis_repository", () => ({}));
jest.mock("../../repositories/sensor_repository", () => ({
  getSensorHistoryBuckets: jest.fn(),
  getSensorExportRows: jest.fn(),
}));

const prisma = require("../../database/connections/prisma_client");
const {
  getSensorHistoryBuckets,
  getSensorExportRows,
} = require("../../repositories/sensor_repository");
const {
  exportSensorCsv,
  getSensorHistory,
} = require("../../controllers/sensor.controller");

const makeRes = () => {
  const res = {};
  res.setHeader = jest.fn();
  res.send = jest.fn();
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};
const ID = "3c1b6a52-9d3e-4f0a-8a47-2b5d7e9f1a10";
const req = (query = {}) => ({ params: { deviceId: ID }, query });
const entry = (t, ph = 6.4) => ({
  timestamp: new Date(t),
  ph,
  moisture: 71.2,
  moistureType: "legacy_index",
  timeSynced: true,
});

describe("exportSensorCsv", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    prisma.device.findUnique.mockResolvedValue({ deviceCode: "ESP32-A" });
  });
  afterEach(() => jest.restoreAllMocks());

  it("reads rows from the database and returns CSV with a WIB column", async () => {
    getSensorExportRows.mockResolvedValue([entry("2026-10-17T07:03:22.000Z")]);
    const res = makeRes();

    await exportSensorCsv(req({ from: "2026-10-01", limit: "2" }), res);

    expect(getSensorExportRows).toHaveBeenCalledWith(
      ID,
      new Date("2026-10-01"),
      null,
      2,
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "text/csv; charset=utf-8",
    );
    expect(res.send).toHaveBeenCalledWith(
      "device_code,timestamp_utc,timestamp_wib,ph,moisture,moisture_type,time_synced\r\n" +
        "ESP32-A,2026-10-17T07:03:22.000Z,2026-10-17 14:03:22,6.4,71.2,legacy_index,true\r\n",
    );
  });

  it("returns 404 for a malformed id or an unknown device", async () => {
    const bad = makeRes();
    await exportSensorCsv({ params: { deviceId: "d1" }, query: {} }, bad);
    prisma.device.findUnique.mockResolvedValue(null);
    const unknown = makeRes();
    await exportSensorCsv(req(), unknown);

    expect(bad.status).toHaveBeenCalledWith(404);
    expect(unknown.status).toHaveBeenCalledWith(404);
    expect(getSensorExportRows).not.toHaveBeenCalled();
  });

  it("rejects an invalid date with 400", async () => {
    const res = makeRes();

    await exportSensorCsv(req({ from: "bukan-tanggal" }), res);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe("getSensorHistory bucketSeconds", () => {
  const from = "2026-10-28T00:00:00.000Z";
  const to = "2026-10-29T00:00:00.000Z";
  const statusOf = (res) => res.status.mock.calls[0][0];

  it("rejects bucketSeconds without from and to", async () => {
    const res = makeRes();

    await getSensorHistory(req({ bucketSeconds: "3600" }), res, jest.fn());

    expect(statusOf(res)).toBe(400);
    expect(getSensorHistoryBuckets).not.toHaveBeenCalled();
  });

  it("rejects a bucket smaller than 60 seconds", async () => {
    const res = makeRes();

    await getSensorHistory(
      req({ from, to, bucketSeconds: "30" }),
      res,
      jest.fn(),
    );

    expect(statusOf(res)).toBe(400);
  });

  it("rejects a range that would produce more than 1000 buckets", async () => {
    const res = makeRes();

    await getSensorHistory(
      req({ from, to, bucketSeconds: "60" }),
      res,
      jest.fn(),
    );

    expect(statusOf(res)).toBe(400);
  });

  it("returns the averaged buckets for a valid range", async () => {
    const buckets = [{ timestamp: from, ph: 6.4, moisture: 55 }];
    getSensorHistoryBuckets.mockResolvedValue(buckets);
    const res = makeRes();

    await getSensorHistory(
      req({ from, to, bucketSeconds: "3600" }),
      res,
      jest.fn(),
    );

    expect(getSensorHistoryBuckets).toHaveBeenCalledWith(
      ID,
      new Date(from),
      new Date(to),
      3600,
    );
    expect(statusOf(res)).toBe(200);
    expect(res.json.mock.calls[0][0].data).toEqual(buckets);
  });
});
