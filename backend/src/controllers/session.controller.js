import {
  createSession as createSessionRecord,
  getSessionById,
  listSessions,
  validateCreateSessionInput,
} from '../services/session.service.js';

export const createSession = (req, res, next) => {
  try {
    const validated = validateCreateSessionInput(req.body);
    const session = createSessionRecord(validated);

    res.status(201).json({
      success: true,
      session,
    });
  } catch (err) {
    next(err);
  }
};

export const getSession = (req, res, next) => {
  try {
    const session = getSessionById(req.params.sessionId);

    res.status(200).json({
      success: true,
      session,
    });
  } catch (err) {
    next(err);
  }
};

export const getAllSessions = (_req, res, next) => {
  try {
    const sessions = listSessions();

    res.status(200).json({
      success: true,
      count: sessions.length,
      sessions,
    });
  } catch (err) {
    next(err);
  }
};
