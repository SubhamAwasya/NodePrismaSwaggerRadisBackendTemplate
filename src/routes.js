const express = require('express');
const authRoute = require('./modules/auth/auth.routes');
const userRoute = require('./modules/user/user.routes');
const uploadRoute = require('./modules/upload/upload.routes');
const adminRoute = require('./modules/admin/admin.routes');
const productRoute = require('./modules/product/product.routes');

const router = express.Router();

const defaultRoutes = [
  {
    path: '/auth',
    route: authRoute,
  },
  {
    path: '/users',
    route: userRoute,
  },
  {
    path: '/upload',
    route: uploadRoute,
  },
  {
    path: '/admin',
    route: adminRoute,
  },
  {
    path: '/products',
    route: productRoute,
  },
];

// Mount all feature routes
defaultRoutes.forEach((route) => {
  router.use(route.path, route.route);
});

module.exports = router;
