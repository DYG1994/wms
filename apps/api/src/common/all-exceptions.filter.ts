import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = '服务器内部错误';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (res && typeof res === 'object' && 'message' in res) {
        const msg = (res as { message: unknown }).message;
        message = Array.isArray(msg) ? msg.join('; ') : String(msg);
      }
    } else if (exception && typeof exception === 'object') {
      const err = exception as { code?: string; message?: string; cause?: { code?: string } };
      const code = err.code ?? err.cause?.code;
      if (code === 'ER_DUP_ENTRY') {
        status = HttpStatus.CONFLICT;
        message = '记录已存在（唯一键冲突）';
      } else if (code === 'ER_NO_REFERENCED_ROW_2') {
        status = HttpStatus.BAD_REQUEST;
        message = '关联的基础资料不存在';
      } else if (err.message) {
        message = err.message;
      }
    }

    if (status >= 500) {
      console.error('[API Error]', exception);
    }

    reply.status(status).send({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
    });
  }
}
