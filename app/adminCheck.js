// Protects the training: only a request with the secret of ADMIN_TOKEN goes through.
// Example: curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" http://localhost:8080/api/nerds/file
var crypto = require('crypto');

function hash(text){
	return crypto.createHash('sha256').update(text).digest();
}

module.exports = function(req, res, next){
	var secret = process.env.ADMIN_TOKEN;
	// Closed when the secret is not set, never open
	if (!secret) {
		console.error('ADMIN_TOKEN is not set, the training is closed');
		return res.status(503).send('Not available');
	}
	var sent = /^Bearer (.+)$/.exec(req.get('Authorization') || '');
	// Same time for a good or a wrong secret, the hashes always have the same length
	if (!sent || !crypto.timingSafeEqual(hash(sent[1]), hash(secret)))
		return res.status(401).send('Wrong secret');
	next();
};
