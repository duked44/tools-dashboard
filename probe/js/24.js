$(function () {
 
    let markers
    const iconDeclusterZoomLevel = 15
    const latitudes = []
    const longitudes = []
    let calls= [];
    let sortBy = ['Levl','IncNo', 'unit', 'address','CD']
    let sortIndex = 1;
    let emsCode = ['36','43', '44', 'ab', 'ar', 'bd', 'bl', 'bp', 'bv', 'ch', 'cp', 'cv', 'de', 'dr','ec','ee','et',
    'fs','fv', 'ge','gsa','gs','he','hi','ia','ip','mc','me','mp','mv','od','se','st','sy','up','echo','bravo','charlie' ]
    const emsIcon = L.icon({
        iconUrl: '/departments/Fire-Rescue/PublishingImages/icons/ems-map-pin-blue.png',
        shadowUrl: '/departments/Fire-Rescue/PublishingImages/icons/marker-shadow.png',

        iconSize: [23, 32], // size of the icon
        shadowSize: [41, 41], // size of the shadow
        iconAnchor: [11, 31], // point of the icon which will correspond to marker's location
        shadowAnchor: [12, 40],  // the same for the shadow
        popupAnchor: [1, -29] // point from which the popup should open relative to the iconAnchor
    });

    const fireIcon = L.icon({
        iconUrl: '/departments/Fire-Rescue/PublishingImages/icons/fire-map-pin-red.png',
        shadowUrl: '/departments/Fire-Rescue/PublishingImages/icons/marker-shadow.png',

        iconSize: [23, 32], // size of the icon
        shadowSize: [41, 41], // size of the shadow
        iconAnchor: [11, 31], // point of the icon which will correspond to marker's location
        shadowAnchor: [12, 40],  // the same for the shadow
        popupAnchor: [1, -29] // point from which the popup should open relative to the iconAnchor
    });

    //create leaflet map object
    const mymap = L.map('map', {
        minZoom: 0,
        maxZoom: 18
    })

    //make request for active calls
    const loadCalls = function () {

        //hideEverything()
        document.getElementById("sortby-1").onclick = function(){sort(0);};
        document.getElementById("sortby-2").onclick = function(){sort(1);};
        document.getElementById("sortby-3").onclick = function(){sort(2);};
        document.getElementById("sortby-4").onclick = function(){sort(3);};        
        document.getElementById("sortby-5").onclick = function(){sort(4);};
      
       /* $.ajax(callsPageSettings.activeCallsURL, {
            success: processCalls,
            error: errorSearchResults,
            dataType: "json"
        })*/
    
        $.getJSON(callsPageSettings.activeCallsURL).done(processCalls)
            .fail(errorSearchResults);

    }

    //empty out the active calls table
    const clearCallsList = function () {
        const callsList = document.getElementById("activeCallsList")
        const callRows = callsList.querySelectorAll(".callRow")

        for (let i = 0; i < callRows.length; i++) {
            callRows[i].parentNode.removeChild(callRows[i])
        }
    }

    //re-size and re-center the map...but not too often
    const reSizeAndReCenter = _.debounce(function () {

        if (latitudes.length >= 2) {
            //re-center the map
            const avgLat = latitudes.reduce(function (total, current, index) { return total + (current - total) / (index + 1) })
            const avgLong = longitudes.reduce(function (total, current, index) { return total + (current - total) / (index + 1) })
            mymap.setView([avgLat, avgLong])

            //recompute map size and apply
            const minLat = latitudes.reduce(function (total, current) { return Math.min(total, current) })
            const maxLat = latitudes.reduce(function (total, current) { return Math.max(total, current) })
            const minLong = longitudes.reduce(function (total, current) { return Math.min(total, current) })
            const maxLong = longitudes.reduce(function (total, current) { return Math.max(total, current) })
            mymap.fitBounds([[maxLat, minLong], [minLat, maxLong]], { padding: [50, 50] })
        }

    }, 1000)

    //react to the geocoding of a single call by plotting it on the map and updating the map size & position
    const generateSingleCallPlotter = function (address, call, tableRow) {

        return function (geocodeResult) {

            call.address= address
            call.tableRow= tableRow
            //add a marker
            let icon = fireIcon
            var firstcode = call.CD.split("-")[0].replace(" ", "");
            if(emsCode.includes(firstcode.toLowerCase())) {
                icon = emsIcon
            }

     /* if (call.unit.substring(0, 1) === "E" ) on 6/19/2020
          || call.unit.substring(0, 1) === "A" || call.unit.substring(0, 1) === "D") {
                //this switch is just to demonstrate different kinds of icons. F, A, and D police units are not EMS!
         */     

        
          //do not plot invalid results
            if (!geocodeResult || !geocodeResult.candidates || geocodeResult.candidates.length !== 1) {
                console.error(["error getting geocode for call at ", address].join(""))
                calls.push(call)
                return
            } 

            const longitude = geocodeResult.candidates[0].location.x
            const latitude = geocodeResult.candidates[0].location.y

            call.longitude= longitude  
            call.latitude= latitude
            call.icon= icon
            call.alt = "Incident " + call.unit;
            calls.push(call);


            let callMarker = L.marker([latitude, longitude], {icon: call.icon, alt: call.alt}).addTo(markers);
            let callPopup = callMarker.bindPopup(["<b>", call.unit, "</b><br />", call.CD, "<br />", address].join(""));
            
            //store latitude & longitude in a global list, adjust map
            latitudes.push(latitude)
            longitudes.push(longitude)
            reSizeAndReCenter()
                 

            //generate a "zoom to this call" function for the call
            const zoomFunction = function () {

                mymap.flyTo([latitude, longitude], iconDeclusterZoomLevel - 1) 

                window.setTimeout(function () {
                    
                    //popup cannot be opened until animations and declustering have finished
                    //this would be more reliable if there were a "finished" event for each of those activities
                    callMarker.openPopup()
                    const selfOrCluster = markers.getVisibleParent(callMarker)
                    if (selfOrCluster && selfOrCluster.spiderfy) {
                         selfOrCluster.spiderfy()
                         callMarker.openPopup()
                    }
                }, 2000)
            }

            //add the function to the table row(s) for this incident and give them a "pointer" cursor to encourage the user to click
            const callsList = document.getElementById("activeCallsList")
            const className = ".cn" + call.IncNo
            const rows = callsList.querySelectorAll(className)

            for (let i = 0; i < rows.length; i++) {
                rows[i].onclick = zoomFunction
                rows[i].onkeypress = zoomFunction
                rows[i].classList.add("geocodedCallRow")
            }
        }
    }

    const processCalls = function (data, status, result) {

        //debugging: show the raw data to help other developers
      /*  document.getElementById("rawData").innerHTML = JSON.stringify(data, null, 4)
*/ 
        if (data.length === 0) {
            nothingFound()
        } else {
            if(!Array.isArray(data)) {
                var aCall = data;
                data = [];
                data.push(aCall);
            }
        
            calls = []
            //clear previous calls
            clearCallsList()
            const callsList = document.getElementById("activeCallsList")

            //show the map (important to do this first so that markers, boundaries, and tiles will work later
            showMap()

            //the map will not know what its screen size is, since it was hidden when instantiated
            mymap.invalidateSize()

            //clear any existing markers
            if (typeof (markers) != "undefined") {
                markers.remove()
            }
            //markers = L.layerGroup().addTo(mymap)
            markers = L.markerClusterGroup({
                disableClusteringAtZoom: iconDeclusterZoomLevel,
                maxClusterRadius: 50 //default is 80
            }).addTo(mymap)

            //center the map at the default initial center location
            mymap.setView([callsPageSettings.centerLatitude, callsPageSettings.centerLongitude])

            //set default boundaries
            mymap.fitBounds([[32.8786955, -96.9751995], [32.587785, -96.6328071]], { padding: [50, 50] })

            //use the Esri basemap used for most other city/NCTOG services; must set boundaries first!
            L.esri.basemapLayer('Topographic').addTo(mymap);

            //process results
           
            const sortedData = data.sort(compareCalls)
            sortedData.forEach(function (call) {

                //add call to HTML
                const address = [("" || call.block), " ", call.Address].join("") /*.replace("/", "and")*/
                const tableRow = ["<tr tabindex='0' class='callRow ",
                    "cn",
                    call.IncNo,
                    "'><td>",
                    call.unit,
                    "</td><td>",
                    call.CD,
                     "</td><td>",
                    call.Levl,
                    "</td><td>",
                    address,                   
                    "</td><td>",
                    call.IncNo,                   
                    "</td></tr>"].join("")
                callsList.insertAdjacentHTML('beforeend', tableRow)
                
                //dispatch one geocoding request for each active call; each will add one active call to the map
                var address2 = address.replace(" / ", " | ");
                const url = callsPageSettings.geocodeURL.replace("STREETADDRESS", address2)
                const plotThisOne = generateSingleCallPlotter(address2, call, tableRow)

              /*  $.get({ url: url, dataType: "json" })
                    .done(plotThisOne)
                    .fail(logGenericError)*/
            $.ajax(url, {
            success: plotThisOne,
            error: logGenericError,
            dataType: "json"
              })

            
            })
        }
    }
   
      const reconstructRow = function (call) {
          
            //do not plot invalid results
            if (!call.longitude || !call.latitude) {
                return
            }

            let callMarker = L.marker([call.latitude, call.longitude], { icon: call.icon }).addTo(markers)
            let callPopup = callMarker.bindPopup(["<b>", call.unit, "</b><br />", call.CD, "<br />", call.address].join(""))
            latitudes.push(call.latitude)
            longitudes.push(call.longitude)
            reSizeAndReCenter()
         
            //generate a "zoom to this call" function for the call
            const zoomFunction = function () {

                mymap.flyTo([call.latitude, call.longitude], iconDeclusterZoomLevel - 1) 

                window.setTimeout(function () {
                    
                    //popup cannot be opened until animations and declustering have finished
                    //this would be more reliable if there were a "finished" event for each of those activities
                    callMarker.openPopup()
                    const selfOrCluster = markers.getVisibleParent(callMarker)
                    if (selfOrCluster && selfOrCluster.spiderfy) {
                         selfOrCluster.spiderfy()
                         callMarker.openPopup()
                    }
                }, 1000)
            }

            //add the function to the table row(s) for this incident and give them a "pointer" cursor to encourage the user to click
            const callsList = document.getElementById("activeCallsList")
            const className = ".cn" + call.IncNo
            const rows = callsList.querySelectorAll(className)

            for (let i = 0; i < rows.length; i++) {
                rows[i].onclick = zoomFunction
                rows[i].onkeypress = zoomFunction                
                rows[i].classList.add("geocodedCallRow")
            }
        }
   
    const sort = function(sortby){
        sortIndex = sortby;
        sortTable(calls);
    }
    const sortTable = function(data){
   
        if (data.length === 0) {
            nothingFound()
        } else {
            //clear previous calls
            clearCallsList()
            const callsList = document.getElementById("activeCallsList")

            //show the map (important to do this first so that markers, boundaries, and tiles will work later
            showMap()
            while (longitudes.length > 0) { longitudes.pop(); }
            while (latitudes.length > 0) { latitudes.pop(); }
            //the map will not know what its screen size is, since it was hidden when instantiated
            mymap.invalidateSize()

            //clear any existing markers
            if (typeof (markers) != "undefined") {
                markers.remove()
            }
            //markers = L.layerGroup().addTo(mymap)
            markers = L.markerClusterGroup({
                disableClusteringAtZoom: iconDeclusterZoomLevel,
                maxClusterRadius: 50 //default is 80
            }).addTo(mymap)

            //center the map at the default initial center location
            mymap.setView([callsPageSettings.centerLatitude, callsPageSettings.centerLongitude])

            //set default boundaries
            mymap.fitBounds([[32.8786955, -96.9751995], [32.587785, -96.6328071]], { padding: [50, 50] })

            //use the Esri basemap used for most other city/NCTOG services; must set boundaries first!
            L.esri.basemapLayer('Topographic').addTo(mymap);

            //process results
            const sortedData = data.sort(compareCalls)
            sortedData.forEach(function (call) { 
                callsList.insertAdjacentHTML('beforeend', call.tableRow)
                reconstructRow(call)

            })
            
        }
    }
           
    //sort calls by Levl, then by incident number
    const compareCalls = function (firstCall, secondCall) {

        //incident number (similar to location but includes element of time)
        const firstVal = firstCall[sortBy[sortIndex]]
        const secondVal = secondCall[sortBy[sortIndex]]
        const result = compareTwo(secondVal, firstVal );
        if (result != 0) {
            return result
        } else {
            if (sortIndex != 2) {
                return compareTwo(firstCall.Levl,secondCall.Levl)
            }else if (sortIndex == 2) {
                return compareTwo(firstCall.IncNo,secondCall.IncNo)
            }
        } 
    }
    const compareTwo = function(first, second){
         if (first < second) {
            return -1
        } else if (first === second) {
          return 0
        } else {
            return 1
        }
    }
   

    //record a generic AJAX error to the browser's JavaScript console
    const logGenericError = function (result, status, error) {
        console.error(result)
        console.error(status)
        console.error(error)
    }

    //handle bad request/internal server errors
    const errorSearchResults = function (result, status, error) {
        if(result && !result.responseText){
            processCalls([], status, result);
        }else{
        showError()
        document.getElementById("errorText").innerText = error
       }
    }

    //hide the map and error messages (at the start of a search)
    const hideEverything = function () {
        $("#map").toggleClass("hidden", true)
        $("#noResultsFound").toggleClass("hidden", true)
        $("#errorMessage").toggleClass("hidden", true)
    }

    //un-hide the map and hide the search error messages
    const showMap = function () {
        $("#map").toggleClass("hidden", false)
        $("#noResultsFound").toggleClass("hidden", true)
        $("#activeCallsListContainer").toggleClass("hidden", false)
        $("#errorMessage").toggleClass("hidden", true)
    }

    //hide the map and show the error message container to the user
    const showError = function () {
        $("#map").toggleClass("hidden", true)
        $("#noResultsFound").toggleClass("hidden", true)
        $("#activeCallsListContainer").toggleClass("hidden", true)
        $("#errorMessage").toggleClass("hidden", false)
    }

    //warn the user that nothing was found
    const nothingFound = function () {
        $("#map").toggleClass("hidden", true)
        $("#noResultsFound").toggleClass("hidden", false)
        $("#activeCallsListContainer").toggleClass("hidden", true)
        $("#errorMessage").toggleClass("hidden", true)
    }

    //begin making requests
    hideEverything()
    loadCalls()
    $("#activeCallsListContainer").toggleClass("hidden", false)
    const interval = window.setInterval(loadCalls, callsPageSettings.refreshInterval)
});

