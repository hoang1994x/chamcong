export default () => {
  const isProd = process.env.NODE_ENV === 'production';
  const jwtSecret = process.env.JWT_SECRET || process.env.SECRET_KEY;
  if (isProd && (!jwtSecret || jwtSecret.includes('default_secret'))) {
    console.warn(
      '⚠️ [Security Warning] JWT_SECRET is not configured securely for production! Please set JWT_SECRET in .env.',
    );
  }

  return {
    port: parseInt(process.env.PORT || '3005', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    appUrl: process.env.APP_URL || 'http://localhost:3002',
    defaultEmailDomain: process.env.DEFAULT_EMAIL_DOMAIN || 'dkpharma.io.vn',
    defaultDepartment: process.env.DEFAULT_DEPARTMENT || 'Tổ chức ',
    defaultUserPassword: process.env.DEFAULT_USER_PASSWORD || '123456@',
    database: {
      host: process.env.DB_HOST || process.env.MYSQL_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || process.env.MYSQL_PORT || '3306', 10),
      username:
        process.env.DB_USER ||
        process.env.DATABASE_USERNAME ||
        process.env.MYSQL_USER ||
        'root',
      password:
        process.env.DB_PASSWORD ??
        process.env.DATABASE_PASSWORD ??
        process.env.MYSQL_PASSWORD ??
        '',
      database: process.env.DB_NAME || process.env.MYSQL_DATABASE || 'dkpharma_db',
    },
    jwt: {
      secret: jwtSecret || 'default_secret_dkrequest_key',
      expiresIn:
        process.env.JWT_EXPIRES_IN || process.env.TOKEN_TIME_LIFE || '100h',
      refreshExpiresIn:
        process.env.JWT_REFRESH_EXPIRES_IN ||
        process.env.REFRESH_TIME_LIFE ||
        '30d',
    },
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
      apiKey: process.env.CLOUDINARY_API_KEY || '',
      apiSecret: process.env.CLOUDINARY_API_SECRET || '',
      folder: process.env.CLOUDINARY_FOLDER || 'dkpharma/image/avatar',
    },
    sap: {
      syncUrl: process.env.SAP_SYNC_URL || '',
      enableCron: process.env.ENABLE_SAP_CRON === 'true',
    },
    hrm: {
      baseUrl: process.env.HRM_BASE_URL || '',
      apiKey: process.env.HRM_API_KEY || process.env.HRM_SYNC_TOKEN || '',
      usersEndpoint: process.env.HRM_USERS_ENDPOINT || '/api/users',
      departmentsEndpoint:
        process.env.HRM_DEPARTMENTS_ENDPOINT || '/api/departments',
      enableCron: process.env.ENABLE_HRM_CRON === 'true',
      cronSchedule: process.env.HRM_CRON_SCHEDULE || '0 2 * * *',
      syncSecret: process.env.HRM_SYNC_SECRET || '',
    },
    cors: {
      origin: process.env.CORS_ORIGIN
        ? process.env.CORS_ORIGIN.split(',')
        : '*',
    },
  };
};
