import { Request, Response, NextFunction } from "express";
import zlib from "zlib";

const MIN_COMPRESS_BYTES = 1024;

function selectEncoding(acceptEncoding: string | undefined): "br" | "gzip" | null {
  if (!acceptEncoding) return null;
  const lower = acceptEncoding.toLowerCase();
  if (/\bbr\b/.test(lower)) return "br";
  if (/\bgzip\b/.test(lower)) return "gzip";
  return null;
}

/**
 * Compress JSON responses with Brotli or Gzip using Node's built-in zlib.
 * Leaves SSE streams, HEAD requests, and small payloads untouched.
 */
export function compressionMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (req.method === "HEAD") {
    next();
    return;
  }

  const encoding = selectEncoding(req.headers["accept-encoding"]);
  if (!encoding) {
    next();
    return;
  }

  const originalJson = res.json.bind(res);

  res.json = ((body: unknown) => {
    if (res.headersSent) {
      return originalJson(body);
    }

    const cacheControl = String(res.getHeader("Cache-Control") || "");
    if (cacheControl.includes("no-transform")) {
      return originalJson(body);
    }

    const payload = JSON.stringify(body);
    if (payload === undefined || Buffer.byteLength(payload, "utf8") < MIN_COMPRESS_BYTES) {
      return originalJson(body);
    }

    const input = Buffer.from(payload, "utf8");
    const onCompressed = (err: Error | null, compressed: Buffer) => {
      if (err || res.headersSent) {
        if (!res.headersSent) originalJson(body);
        return;
      }
      res.vary("Accept-Encoding");
      res.setHeader("Content-Encoding", encoding);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.removeHeader("Content-Length");
      res.send(compressed);
    };

    if (encoding === "br") {
      zlib.brotliCompress(
        input,
        { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
        onCompressed
      );
    } else {
      zlib.gzip(input, { level: 6 }, onCompressed);
    }

    return res;
  }) as Response["json"];

  next();
}
