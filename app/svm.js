// Trains the svm. It replaces node-svm, which is abandoned and does not compile anymore.
// Same steps as before: mean normalization, 4 folds to choose c and gamma, then a training on all the rows.
// The only step left out is the PCA (it was dropping less than 1% of the variance)
var C = [0.01, 0.125, 0.5, 1, 2];
var GAMMA = [0.001, 0.01, 0.5];
var FOLDS = 4;

// Mean and standard deviation of each column
function scale(samples){
	var mean = samples[0].map(function(_, j){
		return samples.reduce(function(sum, row){ return sum + row[j]; }, 0) / samples.length;
	});
	var deviation = mean.map(function(m, j){
		var variance = samples.reduce(function(sum, row){ return sum + Math.pow(row[j] - m, 2); }, 0) / samples.length;
		return Math.sqrt(variance) || 1; // 1 when the column never changes
	});
	return function(row){
		return row.map(function(value, j){ return (value - mean[j]) / deviation[j]; });
	};
}

// F-score of the worst class, 0 when one class is never found
function worst_fscore(predicted, labels){
	return Math.min.apply(null, Array.from(new Set(labels)).map(function(label){
		var good = 0, said = 0, real = 0;
		labels.forEach(function(expected, i){
			if (predicted[i] === label) said++;
			if (expected === label) real++;
			if (predicted[i] === label && expected === label) good++;
		});
		return good === 0 ? 0 : 2 * good / (said + real);
	}));
}

// Fold of each row. The rows of each class are dealt one by one, so each fold has both classes
function deal(labels){
	var seen = {};
	return labels.map(function(label){
		seen[label] = (seen[label] || 0) + 1;
		return seen[label] % FOLDS;
	});
}

// samples: [[5 features]], labels: [0 or 1]. Returns a function giving the class of one row
async function train(samples, labels){
	if (samples.length < FOLDS || new Set(labels).size < 2)
		throw new Error('Not enough companies to train');
	if (samples.some(function(row){ return !row.every(Number.isFinite); }))
		throw new Error('A company has a value that is not a number');

	var SVM = await require('libsvm-js');
	var normalize = scale(samples);
	var rows = samples.map(normalize);
	var folds = deal(labels);

	function fit(c, gamma, x, y){
		var clf = new SVM({type: SVM.SVM_TYPES.C_SVC, kernel: SVM.KERNEL_TYPES.RBF, cost: c, gamma: gamma, cacheSize: 200});
		clf.train(x, y);
		return clf;
	}

	var best = {score: -1};
	C.forEach(function(c){
		GAMMA.forEach(function(gamma){
			var predicted = [];
			for (var k = 0; k < FOLDS; k++) {
				var others = function(_, i){ return folds[i] !== k; };
				var clf = fit(c, gamma, rows.filter(others), labels.filter(others));
				rows.forEach(function(row, i){ if (folds[i] === k) predicted[i] = clf.predictOne(row); });
				clf.free(); // memory of the wasm, javascript does not clean it
			}
			var score = worst_fscore(predicted, labels);
			if (score > best.score) best = {score: score, c: c, gamma: gamma};
		});
	});

	var final = fit(best.c, best.gamma, rows, labels);
	return function(row){ return final.predictOne(normalize(row)); };
}

module.exports = {train: train, scale: scale, worst_fscore: worst_fscore, deal: deal};
