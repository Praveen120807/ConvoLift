import { env } from '../config/env.js';

export const getHealth = (_req, res) => {
  res.status(200).json({
    status: 'UP',
    application: env.appName,
  });
};
