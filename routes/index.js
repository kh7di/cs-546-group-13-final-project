// import wtv routes files we have here
// commented out for now
import planning from "./planning.js";
import authRoutes from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import groupRoutes from "./groups.js";
import calendarRoutes from "./calendarRoutes.js";
import scheduler from "./scheduler.js";

const configRoutes = (app) => {
  app.use(planning);
  app.use("/scheduler", scheduler);
  app.use('/', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/groups', groupRoutes);
  app.use('/', calendarRoutes);
  app.use(/(.*)/, (req, res) => {
    return res.status(404).render('error', {
      title: 'Error',
      message: 'Page not found.'
    });
  });
};

export default configRoutes;