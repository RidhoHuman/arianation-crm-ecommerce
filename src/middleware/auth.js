// src/middleware/auth.js

const { verifyToken } = require('../utils/jwt');
const { AuthenticationError, AuthorizationError } = require('../utils/errors');
const knex = require('../config/knex');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.accessToken;

    if ((!authHeader || !authHeader.startsWith('Bearer ')) && !cookieToken) {
      throw new AuthenticationError('Authentication token is required');
    }

    const token =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : cookieToken;
    const decoded = verifyToken(token);

    const user = await knex('user')
      .select('id', 'email', 'fullName', 'role', 'isActive')
      .where('id', decoded.id)
      .first();

    if (!user) {
      throw new AuthenticationError('User not found');
    }

    if (!user.isActive) {
      throw new AuthenticationError(
        'Akun Anda sedang dinonaktifkan/diblokir oleh Admin. Silakan hubungi Customer Service Arianation.'
      );
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AuthenticationError('Authentication required'));
    }

    if (!roles.some((role) => role.toUpperCase() === (req.user.role || '').toUpperCase())) {
      return next(new AuthorizationError('You do not have permission to perform this action'));
    }

    next();
  };
};

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.accessToken;

    if ((!authHeader || !authHeader.startsWith('Bearer ')) && !cookieToken) {
      return next();
    }

    const token =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : cookieToken;
    const decoded = verifyToken(token);

    const user = await knex('user')
      .select('id', 'email', 'fullName', 'role', 'isActive')
      .where('id', decoded.id)
      .first();

    if (user && user.isActive) {
      req.user = user;
    }

    next();
  } catch (error) {
    next();
  }
};

module.exports = { authenticate, authorize, optionalAuth };
