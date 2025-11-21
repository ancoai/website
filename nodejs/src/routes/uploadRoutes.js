/**
 * File Upload Routes
 * Handle DOCX and TXT file uploads and text extraction
 */
import express from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import authGuard from '../middleware/authGuard.js';
import { promises as fs } from 'fs';
import path from 'path';

const router = express.Router();

// Configure multer for memory storage
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'text/plain',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword'
        ];

        const ext = path.extname(file.originalname).toLowerCase();
        const allowedExts = ['.txt', '.docx', '.doc'];

        if (allowedTypes.includes(file.mimetype) || allowedExts.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('只支持 .txt 和 .docx 文件'));
        }
    }
});

/**
 * POST /api/upload/file
 * Upload and parse text file (TXT or DOCX)
 */
router.post('/file', authGuard, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'No file uploaded'
            });
        }

        const file = req.file;
        const ext = path.extname(file.originalname).toLowerCase();

        let extractedText = '';

        // Extract text based on file type
        if (ext === '.txt') {
            // Plain text file
            extractedText = file.buffer.toString('utf-8');
        } else if (ext === '.docx' || ext === '.doc') {
            // DOCX file - extract text only
            try {
                const result = await mammoth.extractRawText({ buffer: file.buffer });
                extractedText = result.value;

                if (result.messages && result.messages.length > 0) {
                    console.log('[Upload] DOCX parsing warnings:', result.messages);
                }
            } catch (error) {
                console.error('[Upload] DOCX parsing error:', error);
                return res.status(500).json({
                    error: 'File Parse Error',
                    message: '无法解析DOCX文件'
                });
            }
        } else {
            return res.status(400).json({
                error: 'Unsupported File Type',
                message: '不支持的文件类型'
            });
        }

        // Trim and validate extracted text
        extractedText = extractedText.trim();

        if (!extractedText) {
            return res.status(400).json({
                error: 'Empty File',
                message: '文件内容为空'
            });
        }

        // Return extracted text and file info
        res.json({
            success: true,
            file: {
                name: file.originalname,
                type: ext,
                size: file.size,
                text: extractedText,
                charCount: extractedText.length
            }
        });

    } catch (error) {
        console.error('[Upload] File upload error:', error);

        if (error.message === '只支持 .txt 和 .docx 文件') {
            return res.status(400).json({
                error: 'Invalid File Type',
                message: error.message
            });
        }

        res.status(500).json({
            error: 'Upload Failed',
            message: error.message
        });
    }
});

export default router;
