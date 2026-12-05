import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

extendZodWithOpenApi(z);

/** Import `z` from here (not from 'zod') in any file that adds `.openapi()` metadata. */
export { z };
