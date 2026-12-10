import express from "express";
import session from "express-session";
import exphbs from 'express-handlebars';
import configRoutes from "./routes/index.js";
import path from "path";
import { requestLogger } from "./middleware.js";

const app = express();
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

app.engine("handlebars", exphbs.engine({ defaultLayout: "main" }));
app.set("view engine", "handlebars");

configRoutes(app);
app.listen(3000, () => {
  console.log("Reporting live from http://localhost:3000")
});