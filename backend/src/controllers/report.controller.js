import { getReportBySessionId } from '../services/session.service.js';

export const getReport = (req, res, next) => {
  try {
    const report = getReportBySessionId(req.params.sessionId);

    res.status(200).json({
      success: true,
      report,
    });
  } catch (err) {
    next(err);
  }
};
