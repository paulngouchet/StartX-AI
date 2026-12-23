// One prediction: the name of the company and 1 for IPO or 0 for acquired. Collection geeks
var mongoose = require('mongoose');

// define our nerd model
// module.exports allows us to pass this to other files when it is called
module.exports = mongoose.model('Geek', {
    company : {type : String, default: ''},
    prediction: Number



});
