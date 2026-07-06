import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getDatabase, ref, push, set, onValue } from 'firebase/database';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import DonationHeader from "./DonationHeader"
import Footer from '../../Footer/footer'
import '../../css/RequestForm.css';
import "../../css/donationHeader.css"

const RequestListing = ({ dashboardView, handleLocationClick }) => {
    const [showForm, setShowForm] = useState(false);
    const [userName, setUserName] = useState(null);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        location: '',
        expirationDate: '',
        foodType: '',
        foodQuantity: '',
        foodWeight: '',
        pickupDateTime: '',
    });
    const [locationCoords, setLocationCoords] = useState({ lan: '', lng: '' });
    const [tableData, setTableData] = useState([]);
    const [userId, setUserId] = useState(null);
    const [userRole, setUserRole] = useState(null);
    const [profileLoading, setProfileLoading] = useState(true);
    const [currentLocation, setCurrentLocation] = useState(null);
    const location = useLocation();

    useEffect(() => {
        const db = getDatabase();
        const requestsRef = ref(db, 'donationRequests');

        // Fetch data from Firebase on component mount
        onValue(requestsRef, (snapshot) => {
            const data = snapshot.val();
            if (data) {
                const requestsArray = Object.entries(data).map(([requestId, requestData]) => ({
                    requestId,
                    ...requestData
                }));

                // Apply filter based on status
                const filteredRequests = requestsArray.filter(request => request.status !== "received");

                console.log("Filtered Requests:", filteredRequests);

                setTableData(dashboardView ? filteredRequests.slice(-5) : requestsArray);
            }
        });
    }, [dashboardView]);

    useEffect(() => {
        // Listen for changes in authentication state
        const auth = getAuth();
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                setUserId(user.uid);
                setProfileLoading(true);
                const db = getDatabase();
                const userRef = ref(db, `users/${user.uid}`);
                onValue(userRef, (snapshot) => {
                    const userData = snapshot.val();
                    console.log(userData);
                    if (userData) {
                        if (userData.account_type) {
                            setUserRole(userData.account_type.toLowerCase().trim());
                        }
                        if (userData.first_name) {
                            setUserName(capitalizeFirstLetter(userData.first_name));
                        }
                    } else {
                        setUserRole(null);
                    }
                    setProfileLoading(false);
                });
            } else {
                setUserId(null);
                setUserRole(null);
                setProfileLoading(false);
            }
        });

        return () => unsubscribe();
    }, []);

    useEffect(() => {
        if (!dashboardView && !profileLoading && userRole === 'donor') {
            setShowForm(true);
        }
    }, [dashboardView, userRole, profileLoading]);

    function capitalizeFirstLetter(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    const getStatusButtonText = (status) => {
        console.log(status);
        switch (status) {
            case "pending":
                return "Pending";
            case "received":
                return "Received";
            case "deliver":
                return "To Deliver";
            default:
                return "Unknown Status";
        }

    };



    const handleAccept = (requestId) => {
        if (userRole === "volunteer") {
            const db = getDatabase();
            const requestRef = ref(db, `donationRequests/${requestId}`);

            set(requestRef, {
                ...tableData.find(data => data.requestId === requestId),
                status: "pending",
                deliveredBy: userId, // Save the user ID of the volunteer who accepted
            })
                .then(() => {
                    const updatedTableData = tableData.map((data) => {
                        if (data.requestId === requestId) {
                            return { ...data, status: "pending", deliveredBy: userId };
                        }
                        return data;
                    });

                    setTableData(updatedTableData);
                })
                .catch((error) => {
                    console.error("Error updating status:", error);
                });
        }
    };

    const handlePending = (requestId, status) => {
        console.log('handlePending function called');
        if (userRole === "recipient" && status === "pending") {
            const db = getDatabase();
            const requestRef = ref(db, `donationRequests/${requestId}`);

            // Update the status to "received" in the database
            set(requestRef, {
                ...tableData.find(data => data.requestId === requestId),
                status: "received",
                receivedBy: userId, // Save the user ID of the recipient
            })
                .then(() => {
                    // Remove the item from the local state only if it is a dashboard view
                    if (dashboardView) {
                        const updatedTableData = tableData.filter((data) => data.requestId !== requestId);
                        setTableData(updatedTableData);
                    }

                    alert("Delivery received! Status updated to received.");
                })
                .catch((error) => {
                    console.error("Error updating status:", error);
                });
        }
    };


    const handleInputChange = (e) => {
        const { name, value } = e.target;

        if (name === 'location') {
            setFormData(prevData => ({
                ...prevData,
                location: value,
            }));
            const [lan, lng] = value.split(',').map(coord => coord.trim());
            setLocationCoords({ lan, lng });
            setCurrentLocation({ lan, lng });
            console.log(lan, lng);
        } else {
            setFormData(prevData => ({
                ...prevData,
                [name]: value,
            }));
        }
    };

    const handleShowLocation = (lan, lng) => {
        // Open Google Maps with the specified location
        if (!dashboardView) {
            window.open(`https://www.google.com/maps?q=${lan},${lng}`, '_blank');
        }
        handleLocationClick(lan, lng);
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        console.log('handleFormSubmit called', { formData, locationCoords, userRole, userId });

        if (userRole !== 'donor') {
            alert('Only donor accounts can submit donations. Please update your profile to donor.');
            return;
        }

        // Ensure location coordinates are available; try to parse from the entered location string if needed
        let lan = locationCoords.lan;
        let lng = locationCoords.lng;
        if ((!lan || !lng) && formData.location) {
            const parts = formData.location.split(',').map(p => p.trim()).filter(Boolean);
            if (parts.length === 2) {
                lan = parts[0];
                lng = parts[1];
            }
        }

        if (!lan || !lng) {
            alert('Please enter a valid location in latitude, longitude format (e.g. 12.3456, 78.9012).');
            return;
        }

        // Normalize pickupDateTime: accept 'DD-MM-YYYY HH:MM' or 'YYYY-MM-DDTHH:MM'
        let pickupDateTime = formData.pickupDateTime;
        if (pickupDateTime) {
            const ddmmyyyyRegex = /^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})$/; // e.g. 25-02-2026 06:32
            const match = pickupDateTime.match(ddmmyyyyRegex);
            if (match) {
                const [, dd, mm, yyyy, hh, min] = match;
                // convert to YYYY-MM-DDTHH:MM
                pickupDateTime = `${yyyy}-${mm}-${dd}T${hh}:${min}`;
            }
        }

        try {
            const db = getDatabase();
            const requestsRef = ref(db, 'donationRequests');
            const newRequestRef = push(requestsRef);
            const currentTime = new Date();

            await set(newRequestRef, {
                ...formData,
                pickupDateTime: pickupDateTime,
                location: {
                    lan,
                    lng,
                },
                userId: userId,
                userRole: userRole,
                donatedBy: userId,
                deliveredBy: "",
                receivedBy: "",
                status: "deliver",
                time: currentTime.toISOString(),
            });

            alert('Donation added successfully. Thank you for donating!');
            setFormData({
                title: '',
                description: '',
                location: '',
                expirationDate: '',
                foodType: '',
                foodQuantity: '',
                foodWeight: '',
                pickupDateTime: '',
            });
            setLocationCoords({ lan: '', lng: '' });
            setShowForm(false);
        } catch (error) {
            console.error('Error adding donation:', error);
            alert('Donation submission failed. Please try again.');
        }
    };

    const columnsForDashboard = [
        'title',
        'description',
        'foodType',
        'pickupDateTime',
    ];

    const columnsForDonationsPage = [
        'title',
        'description',
        'expirationDate',
        'foodType',
        'foodQuantity',
        'foodWeight',
        'pickupDateTime',
    ];

    const displayedColumns = dashboardView ? columnsForDashboard : columnsForDonationsPage;
    function capitalizeFirstLetter(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
    return (

        <div className="container-fluid pb-3">
            <div className="row">
                {!dashboardView && <DonationHeader />}
                {!dashboardView && (
                    <div className="donation-page-cta p-3">
                        {userId ? (
                            profileLoading ? (
                                <div className="alert alert-secondary">Checking your profile...</div>
                            ) : userRole === "donor" ? (
                                <button className="btn btn-primary mb-3" onClick={() => setShowForm(true)}>
                                    Donate Food Now
                                </button>
                            ) : (
                                <div className="alert alert-info">
                                    Only donor accounts can post food donations. Please <Link to="/personal-info">complete or update your profile</Link> as a donor.
                                </div>
                            )
                        ) : (
                            <div className="alert alert-warning">
                                <span>Please <Link to="/login">login</Link> or <Link to="/register">register</Link> to donate food.</span>
                            </div>
                        )}
                    </div>
                )}
                <div className={'col-md-12 pt-3'}>
                    {dashboardView && (
                        <h5 className="title mb-3 text-secondary" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            Donation Requests
                            {userRole === "donor" && (
                                <button
                                    className="btn btn-primary mb-3 mt-3"
                                    onClick={() => setShowForm(true)}
                                >
                                    Donate
                                </button>
                            )}
                        </h5>
                    )}
                    {showForm && (
                        <div className="form-popup">
                            <div className="form-container">
                                <form className="row g-3" onSubmit={handleFormSubmit}>

                                    <div className="col-md-6">
                                        <label htmlFor="inputTitle" className="form-label">Title</label>
                                        <input
                                            type="text"
                                            name="title"
                                            placeholder="Enter a title"
                                            value={formData.title}
                                            onChange={handleInputChange}
                                            required
                                            className='form-control'
                                        />

                                        <label htmlFor="inputExpirationDate" className="form-label mb-1 mt-2">Expiration Date</label>
                                        <input
                                            type="date"
                                            name="expirationDate"
                                            value={formData.expirationDate}
                                            onChange={handleInputChange}
                                            className='form-control'
                                        />

                                        <label htmlFor="inputFoodType" className="form-label mb-1 mt-2">Food Type</label>
                                        <select
                                            name="foodType"
                                            required
                                            value={formData.foodType}
                                            onChange={handleInputChange}
                                            className='form-control'
                                        >
                                            <option value="" disabled hidden>Select a food type</option>
                                            <option value="Canned Goods">Canned Goods</option>
                                            <option value="Fresh Produce">Fresh Produce</option>
                                            <option value="Packaged Meals">Packaged Meals</option>
                                            <option value="Fruits & Vegetables">Fruits & Vegetables</option>
                                            <option value="Bakery Itmes">Bakery Itmes</option>
                                            <option value="Beverages">Beverages</option>
                                            <option value="Baby Food">Baby Food</option>
                                        </select>

                                    </div>

                                    <div className="col-md-6">
                                        <label htmlFor="inputDescription" className="form-label">Description</label>
                                        <textarea
                                            name="description"
                                            placeholder="Describe the donation"
                                            value={formData.description}
                                            onChange={handleInputChange}
                                            required
                                            rows={7}
                                            className='form-control'
                                        ></textarea>
                                    </div>

                                    <div className="col-md-6">
                                        <label htmlFor="inputQuantity" className="form-label ">Quantity</label>
                                        <input
                                            type="text"
                                            name="foodQuantity"
                                            placeholder="Enter quantity"
                                            value={formData.foodQuantity}
                                            onChange={handleInputChange}
                                            className='form-control'
                                            required
                                        />
                                    </div>
                                    <div className="col-md-6">
                                        <label htmlFor="inputWeight" className="form-label">Weight</label>
                                        <input
                                            type="text"
                                            name="foodWeight"
                                            placeholder="Enter weight in kg"
                                            value={formData.foodWeight}
                                            onChange={handleInputChange}
                                            className='form-control'
                                            required
                                        />
                                    </div>

                                    <div className="col-md-6">
                                        <label htmlFor="inputLocation" className="form-label">Location</label>
                                        <input
                                            type="text"
                                            name="location"
                                            placeholder="Enter latitude, longitude e.g. 12.3456, 78.9012"
                                            value={formData.location}
                                            onChange={handleInputChange}
                                            className='form-control'
                                            required
                                        />
                                        <small className="text-muted">Enter GPS coordinates in the format lat,lng so volunteers can find pickup location.</small>
                                    </div>
                                    <div className="col-md-6">
                                        <label htmlFor="inputTime" className="form-label">Pickup Date & Time</label>
                                        <input
                                            type="text"
                                            name="pickupDateTime"
                                            placeholder="YYYY-MM-DDTHH:MM or DD-MM-YYYY HH:MM"
                                            value={formData.pickupDateTime}
                                            onChange={handleInputChange}
                                            className='form-control'
                                            required
                                        />
                                    </div>

                                    <div className="col-3 location-input">

                                        <a
                                            href="https://www.google.com/maps"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{ fontSize: '12px' }}
                                        >
                                            Search on Google Maps
                                        </a>
                                    </div>
                                    <div className="col-9 location-input">
                                        <p>
                                            search for the location on Google Maps. Right-click on the red marker and copy coordinates.
                                        </p>
                                    </div>

                                    {/* Button */}
                                    <div className="col-6">
                                        <button type="submit" className="btn btn-primary">Submit</button>
                                    </div>
                                    <div className="col-6">
                                        <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Close</button>
                                    </div>
                                </form>
                            </div>
                        </div >
                    )}
                    <div className="table-responsive " >
                        <table className="table table-striped">
                            <thead className="thead-light">
                                <th>S.No</th>
                                {displayedColumns.map(column => (
                                    <th key={column}>
                                        {capitalizeFirstLetter(column)}
                                    </th>
                                ))}
                            </thead>
                            <tbody className='table-body'>
                                {tableData?.map((data, index) => (
                                    <tr key={index}>
                                        <td style={{ width: "50px" }}>{index + 1}</td>
                                        {displayedColumns.map(column => (
                                            <td key={column} style={{ width: "216px" }}>
                                                {column === 'location'
                                                    ? data.location
                                                        ? `${data.location.lan}, ${data.location.lng}`
                                                        : ''
                                                    : data[column]}
                                            </td>
                                        ))}
                                        <td style={{ width: "216px" }}>
                                            {userRole === "volunteer" && (
                                                <div className="btn-group" role="group">
                                                    <button
                                                        type="button"
                                                        className={`btn ${data.status === "pending" ? "btn-warning" : "btn-primary"}`}
                                                        onClick={() => handleAccept(data.requestId)}
                                                        disabled={data.status === "pending"}

                                                    >
                                                        {getStatusButtonText(data.status)}
                                                    </button>
                                                </div>
                                            )}
                                            {userRole === "recipient" && (
                                                <div className="btn-group" role="group">
                                                    {console.log('Button rendering')}
                                                    <button
                                                        type="button"
                                                        className={`btn ${data.status === "pending"
                                                            ? "btn-warning"
                                                            : data.status === "deliver"
                                                                ? "btn-primary"
                                                                : data.status === "received"
                                                                    ? "btn-success"
                                                                    : ""
                                                            }`}
                                                        onClick={() => handlePending(data.requestId, data.status)}

                                                    >
                                                        {getStatusButtonText(data.status)}
                                                    </button>
                                                </div>
                                            )}
                                            <div className="btn-group" role="group">
                                                <button
                                                    type="button"
                                                    className="btn btn-danger"
                                                    onClick={() => handleShowLocation(data.location.lan, data.location.lng)}
                                                >
                                                    Location
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div >

                {!dashboardView && <Footer />}
            </div>
        </div>
    );
};

export default RequestListing;
