// import wtv routes files we have here
// commented out for now
import authRoutes from "./authRoutes.js";
import groupRoutes from "./groups.js";

const configRoutes = (app) => {
  app.use('/', authRoutes);
  app.use('/groups', groupRoutes);
  app.use(/(.*)/, (req, res) => {
    return res.status(404).render('error', {
      title: 'Error',
      message: 'Page not found.'
    });
  });
};

export default configRoutes;