// One company with all its data as a JSON text in details. Collection nerds
// grab the mongoose module
var mongoose = require('mongoose');

// define our nerd model
// module.exports allows us to pass this to other files when it is called
module.exports = mongoose.model('Nerd', {
	company : {type : String, default: ''},
	details: String




});
