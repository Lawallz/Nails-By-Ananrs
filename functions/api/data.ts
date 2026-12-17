import { fetch as handler } from '../../api/data';
export const onRequest = ({ request }: { request: Request }) => handler(request);
