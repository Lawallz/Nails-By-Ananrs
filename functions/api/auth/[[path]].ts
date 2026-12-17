import { fetch as handler } from '../../../api/auth';
export const onRequest = ({ request }: { request: Request }) => handler(request);
