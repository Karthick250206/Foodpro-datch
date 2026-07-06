
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { getAuth, signInWithPopup, GoogleAuthProvider, createUserWithEmailAndPassword } from "firebase/auth";
import { getDatabase, ref, get } from 'firebase/database';
import "../css/login.css";

const Register = () => {
    const [formData, setFormData] = useState({
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [error, setError] = useState("");
    const navigate = useNavigate();
    const location = useLocation();
    const from = location.state?.from || '/personal-info';

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData((prevData) => ({ ...prevData, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (formData.password !== formData.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        const auth = getAuth();
        const email = formData.email;
        const password = formData.password;
        createUserWithEmailAndPassword(auth, email, password)
            .then((userCredential) => {
                // Signed up 
                const user = userCredential.user;
                console.log(user);
                window.localStorage.setItem("user", JSON.stringify(user));
                navigate('/personal-info', { state: { from } });
            })
            .catch((err) => {
                console.log(err.code);
                console.log(err.message);
                setError(err.message);
            });

    };

    const loginWithGoogle = async () => {
        const auth = getAuth();
        const provider = new GoogleAuthProvider();
        try {
            const result = await signInWithPopup(auth, provider);
            const user = result.user;
            window.localStorage.setItem("user", JSON.stringify(user));
            console.log(user);
            const dbRef = ref(getDatabase(), `users/${user.uid}`);
            const snapshot = await get(dbRef);
            if (snapshot.exists()) {
                navigate(from);
            } else {
                navigate('/personal-info', { state: { from } });
            }
        } catch (error) {
            console.error(error);
        }
    };

    const switchToLogin = () => {
        navigate("/login", { state: { from } });
    };

    return (
        <div className="loginMain">
            <div className="wrapper">
                <div className="title-text">
                    <div className="title signup">Signup Form</div>
                </div>
                <div className="form-container">
                    <div className="slide-controls">
                        <input
                            type="radio"
                            name="slide"
                            id="login"
                            checked={false}
                            onChange={switchToLogin}
                        />
                        <input
                            type="radio"
                            name="slide"
                            id="signup"
                            checked={true}
                            onChange={() => { }}
                        />
                        <label htmlFor="login" className="slide login">
                            Login
                        </label>
                        <label htmlFor="signup" className="slide signup">
                            Signup
                        </label>
                        <div className="slider-tab"></div>
                    </div>
                    <div className="form-inner">
                        <form onSubmit={handleSubmit} className="signup">
                            <div className="field">
                                <input
                                    type="text"
                                    placeholder="Email Address"
                                    name="email"
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="field">
                                <input
                                    type="password"
                                    placeholder="Password"
                                    name="password"
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="field">
                                <input
                                    type="password"
                                    placeholder="Confirm password"
                                    name="confirmPassword"
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="field btn">
                                <div className="btn-layer"></div>
                                <input
                                    type="submit"
                                    value="Signup"
                                />
                            </div>
                            {error && <div className="error">{error}</div>}
                            <div className="signup">
                                <div className="signup-connect">
                                    <button type="button" onClick={loginWithGoogle} className="btn btn-social btn-google circular-icon">
                                        <i className="fa fa-google"></i> Sign in with Google
                                    </button>
                                </div>
                            </div>

                            <div className="signup-link">
                                Already a member?{" "}
                                <a href="#" onClick={switchToLogin}>
                                    Login
                                </a>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Register;
