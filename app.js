import express from "express";
import session from "express-session";
import exphbs from 'express-handlebars';
import configRoutes from "./routes/index.js";
import path from "path";
import { requestLogger } from "./middleware.js";

const app = express();
app.get('/js/luxon.mjs', (req,res) => res.sendFile(path.resolve('node_modules/luxon/build/es6/luxon.mjs')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use("/helpers.js", express.static(path.resolve('helpers.js')));

app.use(
  session({
    name: 'Cookie',
    secret: "we-are-group-13",
    resave: false,
    saveUninitialized: false
  })
);
app.use(requestLogger);

// for accessing user info in handlebars files w/o passing everything into res.render every time. Wins
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.engine("handlebars", exphbs.engine({ defaultLayout: "main" }));
app.set("view engine", "handlebars");

configRoutes(app);
const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Reporting live from http://localhost:${port}`)
});