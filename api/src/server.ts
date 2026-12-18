import { env } from "node:process";
import app from "./app.js";

const server = app.listen(env.PORT, () => {
 console.log(
   `Server is running on http://localhost:${env.PORT}`,
 );
});


// const shutdown = (signal: string) => {
//  console.log(`${signal} received. Shutting down server...`);


//  server.close(() => {
//    console.log('HTTP server closed');


//  process.exit(0);
//  });
// };
// process.on('SIGTERM', () => shutdown('SIGTERM'));
// process.on('SIGINT', () => shutdown('SIGINT'));
