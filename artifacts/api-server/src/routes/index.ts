import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tradesRouter from "./trades";
import configRouter from "./config";
import statsRouter from "./stats";
import webhookRouter from "./webhook";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/trades", tradesRouter);
router.use("/", configRouter);
router.use("/", statsRouter);
router.use("/", webhookRouter);

export default router;
