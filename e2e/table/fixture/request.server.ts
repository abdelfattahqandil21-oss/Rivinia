import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';

const engine = new AngularNodeAppEngine({ allowedHosts: ['localhost'] });

export function renderTableRequest(url: string): Promise<Response | null> {
  return engine.handle(new Request(url));
}

export const reqHandler = createNodeRequestHandler(async (request, response) => {
  const result = await engine.handle(request);
  if (result) {
    await writeResponseToNodeResponse(result, response);
  } else {
    response.statusCode = 404;
    response.end();
  }
});
