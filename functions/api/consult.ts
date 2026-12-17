import { fetch as handler } from '../../api/consult';
export const onRequest = ({ request }: { request: Request }) => handler(request);
