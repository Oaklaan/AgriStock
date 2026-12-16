import { randomUUID } from 'crypto';
import { mkdir, readFile, unlink } from 'fs/promises';
import multer from 'multer';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

const MAX_PAYMENT_PROOF_SIZE = 5 * 1024 * 1024;
const allowedTypes: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

class UnsupportedPaymentProofError extends Error {}

function getPaymentProofDirectory() {
  return path.resolve(process.env.PAYMENT_PROOF_DIR || path.join(process.cwd(), 'uploads', 'payment-proofs'));
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => {
      const directory = getPaymentProofDirectory();
      mkdir(directory, { recursive: true }).then(
        () => callback(null, directory),
        (error: Error) => callback(error, directory)
      );
    },
    filename: (_req, file, callback) => {
      callback(null, `${randomUUID()}${allowedTypes[file.mimetype]}`);
    },
  }),
  limits: { fileSize: MAX_PAYMENT_PROOF_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes[file.mimetype]) {
      callback(new UnsupportedPaymentProofError('Payment proof must be a JPEG, PNG, or WebP image'));
      return;
    }
    callback(null, true);
  },
});

export function receivePaymentProof(req: Request, res: Response, next: NextFunction) {
  upload.single('paymentPhoto')(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      res.status(400).json({
        error: error.code === 'LIMIT_FILE_SIZE'
          ? 'Payment photo must be 5 MB or smaller'
          : 'Invalid payment photo upload',
      });
      return;
    }

    if (error instanceof UnsupportedPaymentProofError) {
      res.status(400).json({ error: error.message });
      return;
    }

    next(error);
  });
}

export async function isValidPaymentProof(file: Express.Multer.File) {
  const contents = await readFile(file.path);

  if (file.mimetype === 'image/jpeg') {
    return contents.length >= 3 && contents[0] === 0xff && contents[1] === 0xd8 && contents[2] === 0xff;
  }
  if (file.mimetype === 'image/png') {
    return contents.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (file.mimetype === 'image/webp') {
    return contents.length >= 12 &&
      contents.toString('ascii', 0, 4) === 'RIFF' &&
      contents.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

export async function removePaymentProof(key: string) {
  await unlink(getPaymentProofPath(key)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
}

export function getPaymentProofPath(key: string) {
  if (!/^[0-9a-f-]+\.(jpg|png|webp)$/.test(key)) {
    throw new Error('Invalid payment proof storage key');
  }
  return path.join(getPaymentProofDirectory(), key);
}
