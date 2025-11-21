import { createParser } from 'eventsource-parser';

export function pipeNewapiStream(res, upstream) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const encoder = new TextEncoder();
  const parser = createParser((event) => {
    if (event.type === 'event') {
      res.write(`data: ${event.data}\n\n`);
      if (event.data === '[DONE]') {
        res.end();
      }
    }
  });

  upstream.body.on('data', (chunk) => {
    parser.feed(new TextDecoder().decode(chunk));
  });
  upstream.body.on('end', () => {
    res.end();
  });
  upstream.body.on('error', (err) => {
    res.write(`event: error\n`);
    res.write(`data: ${JSON.stringify({ message: err.message })}\n\n`);
    res.end();
  });
}
