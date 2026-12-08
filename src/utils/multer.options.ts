import { diskStorage } from 'multer';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import * as path from 'path';
import * as fs from 'fs';

const decodeSafeFileName = (originalName: string): string => {
  let decodedName = originalName;
  try {
    decodedName = Buffer.from(originalName, 'latin1').toString('utf8');
  } catch (e) {}
  const timestamp = Date.now();
  const ext = path.extname(decodedName);
  const nameWithoutExt = path.basename(decodedName, ext);
  const safeName = nameWithoutExt.replace(/[\\/:*?"<>|]/g, '_');
  return `${safeName}-${timestamp}${ext}`;
};

export const createUploadDiskOptions = (
  subFolder: string,
  maxFiles = 20,
): MulterOptions => {
  const uploadPath = path.resolve(__dirname, '../../uploads', subFolder);
  if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
  }

  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        cb(null, uploadPath);
      },
      filename: (_req, file, cb) => {
        cb(null, decodeSafeFileName(file.originalname));
      },
    }),
    limits: {
      fileSize: 500 * 1024 * 1024,
      files: maxFiles,
    },
  };
};

export const commentUploadMulterOptions: MulterOptions =
  createUploadDiskOptions('comments', 20);
export const requestUploadMulterOptions: MulterOptions =
  createUploadDiskOptions('requests', 15);
