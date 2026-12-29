import {
  createSession as createSessionRecord,
  getRecurringMistakesForUser,
  getSessionById,
  listSessions,
  validateCreateSessionInput,
} from '../services/session.service.js';

export const createSession = async (req, res, next) => {
  try {
    const validated = validateCreateSessionInput(req.body);
    const session = await createSessionRecord({
      ...validated,
      userId: req.user.id,
    });

    res.status(201).json({
      success: true,
      session,
    });
  } catch (err) {
    next(err);
  }
};

export const getSession = async (req, res, next) => {
  try {
    const session = await getSessionById(req.params.sessionId, req.user.id);

    res.status(200).json({
      success: true,
      session,
    });
  } catch (err) {
    next(err);
  }
};

export const getAllSessions = async (req, res, next) => {
  try {
    const sessions = await listSessions(req.user.id);

    res.status(200).json({
      success: true,
      count: sessions.length,
      sessions,
    });
  } catch (err) {
    next(err);
  }
};

export const getRecurringMistakes = async (req, res, next) => {
  try {
    const result = await getRecurringMistakesForUser(req.user.id);

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};
