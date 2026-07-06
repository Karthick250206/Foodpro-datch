import "../../App.css"
import { useNavigate } from 'react-router-dom';

export default function MainLine({ user, userRole }) {
    const navigate = useNavigate();

    const handleDonateClick = () => {
        const donationTarget = "/new-request";

        if (user) {
            navigate(donationTarget);
        } else {
            navigate("/login", { state: { from: donationTarget } });
        }
    }


    return (
        <div className="textBox">
            <h1>Food Rescue</h1>
            <p>Join Us in Fighting Hunger: Together, Lets Make a Difference by Sharing Meals and Nurturing Hope in Every Bite!</p>
            <button className="ExploreBtn" onClick={handleDonateClick}>
                Donate
            </button>
        </div>
    )
}