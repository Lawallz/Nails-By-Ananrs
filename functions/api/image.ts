import { fetch as handler } from '../../api/image';
export const onRequest = ({ request }: { request: Request }) => handler(request);
