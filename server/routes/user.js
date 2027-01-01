import express from 'express';
import register, { loginUser, verifyUser, myProfile, alluser, updateRole } from '../controllers/user.js';
import { isAuth, isAdmin } from '../middlewares/isAuth.js';
import { validate } from '../middlewares/validate.js';
import { registerBody, verifyBody, loginBody, userIdParams, roleBody, recoveryBody, resetBody } from '../validators/user.js';
import { issueCode, resetPassword } from '../controllers/recovery.js';

const router = express.Router();

router.post("/user/register", validate({ body: registerBody }), register);

router.post("/user/verify", validate({ body: verifyBody }), verifyUser);
router.get("/user/all-user", isAuth, isAdmin, alluser);
router.put(
    "/user/:id/role",
    isAuth,
    isAdmin,
    validate({ params: userIdParams, body: roleBody }),
    updateRole
);

router.post("/user/login", validate({ body: loginBody }), loginUser);
router.post("/user/recovery-code", isAuth, validate({ body: recoveryBody }), issueCode);
router.post("/user/reset-password", validate({ body: resetBody }), resetPassword);
router.get("/user/me", isAuth, myProfile);

export default router;
