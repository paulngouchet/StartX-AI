// modules =================================================
var express        = require('express');
var app            = express();
var mongoose       = require('mongoose');
var bodyParser     = require('body-parser');

// configuration ===========================================
	
// config files
var db = require('./config/db');

var port = process.env.PORT || 8080; // set our port
mongoose.set('sanitizeFilter', true); // an object in a search is never a mongodb operator
mongoose.connect(db.url).catch(function(err){ // connect to our mongoDB database
	console.error('Can not connect to mongodb:', err.message); // the api answers 500
});

// get all data/stuff of the body (POST) parameters
app.use(bodyParser.json()); // parse application/json 
app.use(bodyParser.json({ type: 'application/vnd.api+json' })); // parse application/vnd.api+json as json
app.use(bodyParser.urlencoded({ extended: true })); // parse application/x-www-form-urlencoded

app.use(express.static(__dirname + '/public')); // set the static files location /public/img will be /img for users

// routes ==================================================
require('./app/routes')(app); // pass our application into our routes

// start app ===============================================

var server = app.listen(port, function(){
	console.log('Magic happens on port ' + server.address().port); 			// shoutout to the user
});

exports = module.exports = app; module.exports.server = server; 						// expose app