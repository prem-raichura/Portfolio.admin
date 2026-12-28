import { Worker } from "bullmq";

import {
  queueConnection,
} from "../../config/queue.js";

import { saveRequestLog } from "./logs.store.js";

const logsWorker = new Worker(
  "logsQueue",
  // The log keeps the time of the request, even when it waited in the queue.
  (job) => saveRequestLog({ ...job.data, timestamp: job.timestamp }),
  {
    connection: queueConnection,
  }
);

logsWorker.on(
  "completed",
  (job) => {

    console.log(
      `Logs job ${job.id} completed`
    );
  }
);

logsWorker.on(
  "failed",
  (job, err) => {

    console.log(
      `Logs job ${job?.id} failed`
    );

    console.log(err);
  }
);
