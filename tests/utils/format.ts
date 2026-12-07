// Every hamur a test starts writes text, whoever runs the suite: an agent's or a CI runner's variables would pick another format.
process.env.HAMUR_FORMAT ??= "text"
