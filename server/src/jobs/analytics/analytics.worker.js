import { Worker } from "bullmq";

import {
  queueConnection,
} from "../../config/queue.js";

import { saveAnalyticsEvent } from "./analytics.events.js";

const analyticsWorker = new Worker(
  "analyticsQueue",
  // The event keeps the time it happened, even when it waited in the queue.
  (job) =>
    saveAnalyticsEvent(job.name, { ...job.data, timestamp: job.timestamp }),
  {
    connection: queueConnection,
  }
);

analyticsWorker.on("completed", (job) => {
  console.log(`Analytics Job ${job.id} completed`);
});

analyticsWorker.on("failed", (job, err) => {
  console.log(`Analytics Job ${job?.id} failed`);
  console.log(err);
});

console.log("Analytics Worker Started");
