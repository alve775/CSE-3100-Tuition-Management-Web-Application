// Express 4 doesn't notice when an async function fails, so without this the request
// would hang. next(error) passes the error on to errorHandler.js, which answers it.
const TryCatch = (handler) => {
    return async(req, res, next) => {
        try {
            await handler(req, res, next);
        } catch (error) {
            next(error);
        }
    }
}

export default TryCatch;
