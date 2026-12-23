module.exports = function(app){
	// Same capital as the files, if not it does not start on linux
	var Nerd = require('./models/Nerd');
	var Geek = require('./models/Geek');
	var svm = require('./svm');
	var admin = require('./adminCheck');
	var path = require('path');
	var fs = require('fs').promises;
	var jsonexport = require('jsonexport');
	var csv = require('csv-array');

	var CSV_FILE = path.join(__dirname, '../file4.csv');
	var training = false; // only one training at a time

	// Save one company or one prediction. The same name is updated, before each run added all of them again
	function save_one(Model, company, values){
		return Model.updateOne({company: company}, {$set: values}, {upsert: true});
	}

	// Reads one file of mattermark, a list of companies where each one is a json text. Returns the lines for the csv
	async function data_exit(file){
		var json_csv = [];
		var json_data = JSON.parse(await fs.readFile(file, 'utf8'));
		for (var i = 0; i < json_data.length; i++){
			var company = JSON.parse(json_data[i]);
			// Keeps the companies having the 5 features
			if (company["mattermark_score"] != null && company["employees"] != null && company["website_uniques"] != null && company["total_funding"] != null && company["business_models"] != null){
				await save_one(Nerd, company["name"], {details: json_data[i]});
				json_csv.push({name: company["name"], stage: company["stage"], mattermark_score: parseInt(company["mattermark_score"]), employees: parseInt(company["employees"]), website_uniques: parseInt(company["website_uniques"]), total_funding: parseInt(company["total_funding"]), business_models: company["business_models"][0]});
			}
		}
		return json_csv;
	}

	// Writes file4.csv again from the 4 files. They are not in the repo, so most of the time the csv is kept
	async function write_csv(){
		var files = ['filterData.txt', 'exited_ipo.txt', 'exited_acquired.txt', 'big_startups_info.txt'];
		var json_csv = [];
		try {
			for (var i = 0; i < files.length; i++)
				json_csv = json_csv.concat(await data_exit(path.join(__dirname, files[i])));
		} catch (err) {
			// With a missing file we keep the file4.csv we already have, it was replaced by an empty one
			if (err.code !== 'ENOENT') throw err;
			return console.log('using the file4.csv already here');
		}
		if (json_csv.length === 0) return console.log('no company in the 4 files, file4.csv is kept');
		// A second file first, so a stop in the middle does not lose the csv
		await fs.writeFile(CSV_FILE + '.tmp', await jsonexport(json_csv));
		await fs.rename(CSV_FILE + '.tmp', CSV_FILE);
	}

	// The 5 features of a company, divided by the biggest value of the data
	function features(company){
		return [
			parseFloat(company["mattermark_score"])/608,
			parseFloat(company["employees"])/61162,
			parseFloat(company["website_uniques"])/24617874,
			parseFloat(company["total_funding"])/96627980,
			company["business_models"] == "B2B" ? 1 : 0
		];
	}

	// Splits the csv: exited companies to train (0 acquired, 1 ipo), the others to predict
	async function generate_data(){
		await fs.access(CSV_FILE);
		var companies = await new Promise(function(resolve){ csv.parseCSV(CSV_FILE, resolve); });
		var data = {to_train: [], to_predict: []};
		for (var i = 0; i < companies.length; i++){
			var company = companies[i];
			// Only added when the company is not there: with file4.csv alone the page had nothing to show
			await Nerd.updateOne({company: company["name"]}, {$setOnInsert: {details: JSON.stringify(company)}}, {upsert: true});
			var row = {name: company["name"], input: features(company), target: company["stage"] == "exited (ipo)" ? 1 : 0};
			var exited = company["stage"] == "exited (acquired)" || company["stage"] == "exited (ipo)";
			if (exited && company["name"] != "Uber" && company["name"] != "Coinbase") data.to_train.push(row);
			else data.to_predict.push(row);
		}
		return data;
	}

	// Trains the svm and saves one prediction per company.
	// Building an svm because of lack of enough data to use a neural network, i will get back to it if i have at least 1000 samples per category (3)
	async function ai(data){
		var predict = await svm.train(
			data.to_train.map(function(row){ return row.input; }),
			data.to_train.map(function(row){ return row.target; })
		);
		var all = data.to_train.concat(data.to_predict);
		for (var i = 0; i < all.length; i++)
			await save_one(Geek, all[i].name, {prediction: predict(all[i].input)});
	}

	// server routes ===========================================================
	// Trains again, a POST with the secret of adminCheck.js
	app.post('/api/nerds/file', admin, async function(req, res) {
		if (training) return res.status(409).send("A training is already running");
		training = true;
		try {
			await write_csv();
			await ai(await generate_data());
			res.send("done");
		} catch (err) {
			console.error('Training:', err);
			res.status(500).send("The training did not work");
		} finally {
			training = false;
		}
	});

	// Companies and predictions for the page. The details of mattermark are not sent, the page does not show them
	app.get('/api/nerds', async function(req, res){
		try {
			var nerds = await Nerd.find({}, {company: 1, _id: 0});
			var geeks = await Geek.find({}, {company: 1, prediction: 1, _id: 0});
			res.json([nerds, geeks]);
		} catch (err) {
			console.error('Reading:', err.message);
			res.status(500).send("Can not read the companies");
		}
	});

	// frontend routes =========================================================
	// An unknown api address is an error, not the page
	app.use('/api', function(req, res){
		res.status(404).send("Not found");
	});

	// route to handle all angular requests
	app.get('*', function(req, res) {
		res.sendFile(path.join(__dirname, '../public/index.html'));
	});

};
