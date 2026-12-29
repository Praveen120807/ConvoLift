import { getReportBySessionId } from '../services/session.service.js';

export const getReport = async (req, res, next) => {
  try {
    const report = await getReportBySessionId(req.params.sessionId, req.user.id);

    res.status(200).json({
      success: true,
      report,
    });
  } catch (err) {
    next(err);
  }
};
