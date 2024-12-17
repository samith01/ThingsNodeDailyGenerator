export default function SignIn({ credentials, onSignIn }) {
    const handleInputChange = (e) => {
      credentials.current[e.target.id] = e.target.value;
    };
  
    return (
      <div id="signInSection">
        <h3>Sign In</h3>
        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            type="text"
            id="username"
            placeholder="Enter Username"
            onChange={handleInputChange}
            value={credentials.current['username']}
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            type="password"
            id="password"
            placeholder="Enter Password"
            onChange={handleInputChange}
            value={credentials.current['password']}
          />
        </div>
        <button
          id="signInButton"
          className="btn-success"
          onClick={onSignIn}
        >
          Sign In
        </button>
      </div>
    );
  }
  