angular.module('GeekCtrl', []).controller('GeekController', function($scope,  $sce, $http) {
	$scope.tagline = 'The square root of life is pi!';
	$scope.to_search = "Facebook"
	$scope.name = ""
	$scope.prediction = ""
	$scope.url = $sce.trustAsResourceUrl("https://techcrunch.com/")
	
	$scope.search = function() {
		$scope.name = $scope.to_search
		$scope.prediction = ""
		// Real prediction of the svm, before it was IPO for every company
		$http.get("/api/nerds").then(function(response) {
			var found = response.data[1].filter(function(geek) {
				return geek.company.toLowerCase() == $scope.name.toLowerCase()
			})[0]
			if (!found) $scope.prediction = "No prediction for this company"
			else $scope.prediction = found.prediction == 1 ? "IPO" : "ACQUIRED"
		}, function() {
			$scope.prediction = "The server does not answer"
		});
		var display = "https://techcrunch.com/tag/" + encodeURIComponent($scope.to_search) + "/"
		$scope.url = $sce.trustAsResourceUrl(display)
	};
});
