// Home page, search is a test and is not used by the view
angular.module('MainCtrl', []).controller('MainController', function($scope) {
	$scope.tagline = 'To the moon and back!';
	
	$scope.search = function() {
		$scope.tagline = 'Fake Duck Duck Go';
		console.log("clicked")
	};

});
