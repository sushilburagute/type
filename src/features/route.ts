import routes from './routes.json'
export const route = Object.entries(routes).find(
  ([key]) => location.pathname.replaceAll('/', '') === key,
)?.[1]
